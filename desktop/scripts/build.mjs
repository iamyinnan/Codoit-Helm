#!/usr/bin/env node
/**
 * Desktop app build pipeline. Produces `release/mac-arm64/DeepSeek Harness.app`
 * (plus a zip) containing:
 *   - dist-dsh/       a standalone deploy of the @deepseek-ai/dsh CLI with its
 *                     production node_modules and the built frontend dist
 *   - node-runtime/   a standalone Node.js v24 runtime (darwin-arm64)
 *   - the Electron shell from this directory, with the generated app icon
 *
 * Prereqs: repo dependencies installed (`pnpm install` at the repository
 * root) and `npm install` in this directory (electron, electron-builder).
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync as fsWriteFile } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DESKTOP_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const REPO_ROOT = path.join(DESKTOP_ROOT, '..')
const CACHE_DIR = path.join(DESKTOP_ROOT, '.cache')
const DEPLOY_DIR = path.join(DESKTOP_ROOT, 'dist-dsh')
const NODE_RUNTIME_DIR = path.join(DESKTOP_ROOT, 'node-runtime')
const BUILD_DIR = path.join(DESKTOP_ROOT, 'build')
const ICNS_PATH = path.join(BUILD_DIR, 'icon.icns')

const run = (cmd, args, cwd) => {
  console.log(`\n$ ${cmd} ${args.join(' ')}`)
  execFileSync(cmd, args, { cwd, stdio: 'inherit' })
}

/** The repo artifacts this pipeline consumes. The web dist is ALWAYS rebuilt
 * (fast Vite build) so frontend edits land in the package; the compiled
 * library is rebuilt only when missing. */
function ensureRepoBuilt() {
  const cliEntry = path.join(REPO_ROOT, 'apps', 'cli', 'lib', 'bin.js')
  const webDist = path.join(REPO_ROOT, 'apps', 'web', 'dist', 'index.html')
  if (existsSync(cliEntry)) {
    console.log('rebuilding the web frontend (always)')
    run('pnpm', ['--filter', '@deepseek-ai/dsh-web-frontend', 'run', 'build'], REPO_ROOT)
  } else {
    console.log('repository build artifacts missing — running `pnpm build` at the repository root')
    run('pnpm', ['build'], REPO_ROOT)
  }
  if (!existsSync(cliEntry) || !existsSync(webDist)) {
    throw new Error(`repository build did not produce ${cliEntry} / ${webDist}`)
  }
  console.log('repository build artifacts present')
}

/** `pnpm deploy` cannot reproduce the workspace's real resolution graph; the
 * closure copy reproduces exactly what Node loads from the checkout. */
function materializeCli() {
  run('node', ['scripts/copy-closure.mjs'], DESKTOP_ROOT)
  const required = [
    path.join(DEPLOY_DIR, 'root', 'apps', 'cli', 'lib', 'bin.js'),
    path.join(DEPLOY_DIR, 'root', 'apps', 'cli', 'config', 'agent-presets'),
    path.join(DEPLOY_DIR, 'root', 'packages', 'bundle', 'web-app', 'lib', 'index.js'),
    path.join(DEPLOY_DIR, 'root', 'apps', 'web', 'dist', 'index.html'),
  ]
  for (const check of required) {
    if (!existsSync(check)) throw new Error(`deployed tree is missing ${check}`)
  }
  console.log(`deployed CLI tree at ${DEPLOY_DIR}`)
}

/** Download and extract the latest Node.js v24 LTS darwin-arm64 runtime. */
async function ensureNodeRuntime() {
  if (existsSync(path.join(NODE_RUNTIME_DIR, 'bin', 'node'))) {
    console.log(`node runtime already present at ${NODE_RUNTIME_DIR}`)
    return
  }
  mkdirSync(CACHE_DIR, { recursive: true })
  const index = await (await fetch('https://nodejs.org/dist/index.json')).json()
  const candidate = index.find((entry) => entry.version.startsWith('v24.') && entry.lts !== false)
    ?? index.find((entry) => entry.version.startsWith('v24.'))
  if (!candidate) throw new Error('no v24 release found in the Node.js dist index')
  const version = candidate.version
  const archiveName = `node-${version}-darwin-arm64.tar.xz`
  const archivePath = path.join(CACHE_DIR, archiveName)
  if (!existsSync(archivePath) || statSync(archivePath).size === 0) {
    console.log(`downloading ${archiveName} …`)
    const response = await fetch(`https://nodejs.org/dist/${version}/${archiveName}`)
    if (!response.ok) throw new Error(`download failed: ${response.status} ${response.statusText}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    fsWriteFile(archivePath, bytes)
  } else {
    console.log(`using cached ${archiveName}`)
  }
  const extractRoot = path.join(CACHE_DIR, `node-${version}-darwin-arm64`)
  if (!existsSync(path.join(extractRoot, 'bin', 'node'))) {
    rmSync(extractRoot, { recursive: true, force: true })
    mkdirSync(extractRoot, { recursive: true })
    run('tar', ['-xJf', archivePath, '--strip-components=1', '-C', extractRoot], DESKTOP_ROOT)
  }
  rmSync(NODE_RUNTIME_DIR, { recursive: true, force: true })
  execFileSync('mv', [extractRoot, NODE_RUNTIME_DIR])
  if (!existsSync(path.join(NODE_RUNTIME_DIR, 'bin', 'node'))) {
    throw new Error('extracted node runtime has no bin/node')
  }
  console.log(`node runtime ready at ${NODE_RUNTIME_DIR} (${version})`)
}

function ensureIcon() {
  if (existsSync(ICNS_PATH)) {
    console.log(`app icon already present at ${ICNS_PATH}`)
    return
  }
  run('node', ['scripts/gen-icons.cjs'], DESKTOP_ROOT)
  if (!existsSync(ICNS_PATH)) throw new Error(`icon generation did not produce ${ICNS_PATH}`)
}

function packageApp() {
  run('npx', ['electron-builder', '--mac', '--arm64'], DESKTOP_ROOT)
  const appBundle = path.join(DESKTOP_ROOT, 'release', 'mac-arm64', 'DeepSeek Harness.app')
  if (!existsSync(appBundle)) throw new Error(`electron-builder did not produce ${appBundle}`)
  // Ad-hoc deep signature: arm64 macOS executes nothing unsigned, and a
  // consistent identity avoids "damaged app" on first launch.
  run('codesign', ['--force', '--deep', '--sign', '-', appBundle], DESKTOP_ROOT)
  const dmg = path.join(DESKTOP_ROOT, 'release', 'DeepSeek Harness-0.1.0-rc.5-arm64.dmg')
  console.log(`\nDONE: ${appBundle}`)
  if (existsSync(dmg)) console.log(`DONE: ${dmg}`)
}

ensureRepoBuilt()
materializeCli()
await ensureNodeRuntime()
ensureIcon()
packageApp()
