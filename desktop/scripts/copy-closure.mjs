#!/usr/bin/env node
/**
 * Materializes a standalone, self-contained copy of the `@deepseek-ai/dsh`
 * CLI (apps/cli) and everything its web profile resolves at runtime.
 *
 * The workspace resolves workspace packages (vendor/, packages/, apps/) as
 * symlinks to their SOURCE directories and registry packages through the
 * pnpm store (node_modules/.pnpm). This script walks the real resolution
 * graph — starting at apps/cli and following only production/peer/optional
 * dependency edges named in each unit's package.json — then copies every
 * reached directory into <out>/root preserving its repository-relative path.
 * Because the relative geometry between units is preserved, every internal
 * symlink keeps resolving inside the copy. The CLI then runs from
 * <out>/root/apps/cli/lib/bin.js exactly as it does from the checkout.
 */

import { existsSync, mkdirSync, readdirSync, rmSync, chmodSync, statSync, realpathSync, cpSync, readFileSync, readlinkSync, symlinkSync, lstatSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DESKTOP_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const REPO_ROOT = path.join(DESKTOP_ROOT, '..')
const OUT_ROOT = path.join(DESKTOP_ROOT, 'dist-dsh', 'root')

const CLI_DIR = path.join(REPO_ROOT, 'apps', 'cli')

/** True when the entry is a directory (following symlink chains). */
function isDir(entryPath) {
  try { return statSync(entryPath).isDirectory() } catch { return false }
}

/** Absolute real path of an entry; undefined when it cannot be resolved. */
function realEntry(entryPath) {
  try { return realpathSync(entryPath) } catch { return undefined }
}

/** Read one package.json's production-relevant dependency edge names. */
function prodEdgeNames(pkgDir) {
  const manifestPath = path.join(pkgDir, 'package.json')
  if (!existsSync(manifestPath)) return []
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    return [
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.optionalDependencies ?? {}),
      ...Object.keys(manifest.peerDependencies ?? {}),
    ]
  } catch { return [] }
}

/** The node_modules entry path for a (possibly scoped) package name. */
function nmEntry(unitDir, name) {
  return path.join(unitDir, 'node_modules', name)
}

/** Marks the boundary between the store root and a key: `<repo>/node_modules/.pnpm/`. */
const PNPM_MARKER = `${path.sep}node_modules${path.sep}.pnpm${path.sep}`

/** The key's node_modules directory for a unit that lives under the store. */
function storeKeyNodeModules(unit) {
  const keyIndex = unit.indexOf(PNPM_MARKER)
  if (keyIndex === -1) return undefined
  const rest = unit.slice(keyIndex + PNPM_MARKER.length) // <key>/node_modules/<pkg>
  const keyEnd = rest.indexOf(path.sep)
  if (keyEnd === -1) return undefined
  return unit.slice(0, keyIndex + PNPM_MARKER.length + keyEnd) + `${path.sep}node_modules`
}

/** Collect every unit reachable from the CLI through prod dependency edges. */
function collectClosure() {
  const units = new Map()
  const queue = [CLI_DIR]
  const addUnit = (real) => {
    if (real !== undefined && !units.has(real)) {
      units.set(real, true)
      queue.push(real)
    }
  }
  for (const unit of queue) units.set(unit, true)

  let head = 0
  while (head < queue.length) {
    const unit = queue[head]
    head += 1
    // A store key's node_modules holds the package plus its co-located
    // dependencies (platform-specific optional packages resolve as siblings
    // from inside the package, not through its own node_modules); every
    // sibling is therefore part of the same reachable set. A sibling that is
    // a scope directory (no package.json) contributes its children — the
    // co-located packages themselves.
    const keyNodeModules = storeKeyNodeModules(unit)
    if (keyNodeModules !== undefined) {
      for (const sibling of readdirSync(keyNodeModules)) {
        const siblingReal = realEntry(path.join(keyNodeModules, sibling))
        if (siblingReal === undefined) continue
        if (existsSync(path.join(siblingReal, 'package.json'))) {
          addUnit(siblingReal)
        } else {
          for (const child of readdirSync(siblingReal)) {
            addUnit(realEntry(path.join(siblingReal, child)))
          }
        }
      }
    }
    for (const name of prodEdgeNames(unit)) {
      const entryPath = nmEntry(unit, name)
      if (!isDir(entryPath)) continue
      const real = realEntry(entryPath)
      if (real === undefined) continue
      if (!real.startsWith(`${REPO_ROOT}${path.sep}`)) {
        throw new Error(`dependency ${name} of ${unit} resolves outside the repository: ${real}`)
      }
      addUnit(real)
    }
  }
  return units
}

/**
 * Copy a link-farm directory's entries that point at collected units,
 * recursively: real scope directories keep only their collected children,
 * and real package directories are left to their own unit copy. Both
 * `node_modules` (root hoists) and `node_modules/.pnpm/node_modules` (pnpm's
 * store-level backstop for unhoisted resolution — where dynamically imported
 * platform packages like node-addon-require-builtin-darwin-arm64 resolve)
 * need this treatment, as does each collected store key's own node_modules
 * (its co-located sibling links).
 */
function copyFarm(sourceDir, units, skipEntries = []) {
  if (!isDir(sourceDir)) return
  let links = 0
  const walk = (dir, destDir) => {
    for (const entry of readdirSync(dir)) {
      if (skipEntries.includes(entry)) continue
      const source = path.join(dir, entry)
      const dest = path.join(destDir, entry)
      const real = realEntry(source)
      let target
      try { target = readlinkSync(source) } catch {
        // A real directory: skip collected packages (their own copy covers
        // them) and uncollected packages; recurse into scope directories.
        if (!isDir(source)) continue
        if (existsSync(path.join(source, 'package.json'))) continue
        if (real !== undefined && units.has(real)) continue
        mkdirSync(dest, { recursive: true })
        walk(source, dest)
        continue
      }
      // A symlink: keep it only when it points at a collected unit.
      if (real === undefined || !units.has(real)) continue
      mkdirSync(path.dirname(dest), { recursive: true })
      rmSync(dest, { recursive: true, force: true })
      symlinkSync(target, dest, 'dir')
      links += 1
    }
  }
  walk(sourceDir, path.join(OUT_ROOT, path.relative(REPO_ROOT, sourceDir)))
  console.log(`recreated ${links} farm links from ${path.relative(REPO_ROOT, sourceDir)}`)
}

/** Restore the executable bit on node-pty's macOS spawn helper (its postinstall). */
function repairSpawnHelpers() {
  const storeRoot = path.join(OUT_ROOT, 'node_modules', '.pnpm')
  if (!isDir(storeRoot)) return
  for (const key of readdirSync(storeRoot)) {
    if (!key.startsWith('node-pty@')) continue
    const ptyRoot = path.join(storeRoot, key, 'node_modules', 'node-pty')
    for (const helper of ['prebuilds/darwin-arm64/spawn-helper', 'build/Release/spawn-helper']) {
      const helperPath = path.join(ptyRoot, helper)
      if (existsSync(helperPath)) chmodSync(helperPath, 0o755)
    }
  }
}

/**
 * Delete dangling symlinks from the copied tree. Unit copies keep their
 * node_modules verbatim, including edges to packages outside the production
 * closure (dev-only links) whose targets were not copied; nothing resolves
 * through them at runtime, and packaging tools that follow symlinks choke on
 * them. Broken links whose targets were never needed are simply removed.
 */
function pruneBrokenLinks() {
  let removed = 0
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const entryPath = path.join(dir, entry)
      let stats
      try { stats = lstatSync(entryPath) } catch { continue }
      if (stats.isDirectory()) {
        walk(entryPath)
      } else if (stats.isSymbolicLink()) {
        let target
        try { target = readlinkSync(entryPath) } catch { continue }
        const resolved = path.resolve(path.dirname(entryPath), target)
        if (!existsSync(resolved)) {
          rmSync(entryPath, { force: true })
          removed += 1
        }
      }
    }
  }
  walk(OUT_ROOT)
  console.log(`pruned ${removed} dangling symlinks`)
}

/**
 * Delete source maps from the copied tree. They are dev-only, and each one
 * embeds absolute paths of the machine that built the bundle (username and
 * checkout location) — noise in a shipped artifact, so the packaged app must
 * not contain them.
 */
function stripSourceMaps() {
  let removed = 0
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const entryPath = path.join(dir, entry)
      let stats
      try { stats = lstatSync(entryPath) } catch { continue }
      if (stats.isDirectory()) {
        walk(entryPath)
      } else if (entry.endsWith('.map')) {
        rmSync(entryPath, { force: true })
        removed += 1
      }
    }
  }
  walk(OUT_ROOT)
  console.log(`stripped ${removed} source maps`)
}

/**
 * Delete pnpm's `.bin` shim directories. The shims embed absolute
 * build-machine paths, and nothing inside the packaged app ever executes
 * them (the server is launched as `node lib/bin.js` directly), so the
 * shipped artifact must not carry them.
 */
function stripBinShims() {
  let removed = 0
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const entryPath = path.join(dir, entry)
      let stats
      try { stats = lstatSync(entryPath) } catch { continue }
      if (entry === '.bin' && stats.isDirectory()) {
        rmSync(entryPath, { recursive: true, force: true })
        removed += 1
      } else if (stats.isDirectory()) {
        walk(entryPath)
      }
    }
  }
  walk(OUT_ROOT)
  console.log(`stripped ${removed} .bin shim directories`)
}

/**
 * Rewrite the build-machine checkout path inside client-bundle region
 * comments (`//#region \0dsh-css:<repo-absolute-path>` — tsdown's CSS
 * virtual-module markers, cosmetic only) to a repo-relative form, so no
 * local username or directory layout leaks into the shipped artifact.
 */
function scrubBuildPaths() {
  const marker = `\\0dsh-css:${REPO_ROOT}/`
  let rewritten = 0
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const entryPath = path.join(dir, entry)
      let stats
      try { stats = lstatSync(entryPath) } catch { continue }
      if (stats.isSymbolicLink()) continue
      if (stats.isDirectory()) {
        walk(entryPath)
      } else if (stats.isFile()) {
        const raw = readFileSync(entryPath)
        if (!raw.includes(marker)) continue
        writeFileSync(entryPath, raw.toString('utf8').replaceAll(marker, '\\0dsh-css:'))
        rewritten += 1
      }
    }
  }
  walk(OUT_ROOT)
  console.log(`scrubbed build paths in ${rewritten} files`)
}

function main() {
  if (!existsSync(path.join(CLI_DIR, 'lib', 'bin.js'))) {
    throw new Error('apps/cli/lib/bin.js missing — run `pnpm build` at the repository root first')
  }
  if (!existsSync(path.join(REPO_ROOT, 'apps', 'web', 'dist', 'index.html'))) {
    throw new Error('apps/web/dist/index.html missing — run `pnpm build` at the repository root first')
  }

  const units = collectClosure()
  console.log(`closure: ${units.size} units`)

  rmSync(path.dirname(OUT_ROOT), { recursive: true, force: true })
  mkdirSync(OUT_ROOT, { recursive: true })

  for (const unit of [...units.keys()].sort((a, b) => a.length - b.length)) {
    const rel = path.relative(REPO_ROOT, unit)
    cpSync(unit, path.join(OUT_ROOT, rel), { recursive: true, verbatimSymlinks: true })
  }

  // Link layers: each collected store key's co-located siblings, the root
  // hoists (never descending into .pnpm keys), and the store-level farm.
  const keyDirs = new Set()
  for (const unit of units.keys()) {
    const keyNodeModules = storeKeyNodeModules(unit)
    if (keyNodeModules !== undefined) keyDirs.add(keyNodeModules)
  }
  for (const keyDir of keyDirs) copyFarm(keyDir, units)
  copyFarm(path.join(REPO_ROOT, 'node_modules'), units, ['node_modules', '.pnpm'])
  copyFarm(path.join(REPO_ROOT, 'node_modules', '.pnpm', 'node_modules'), units)
  pruneBrokenLinks()
  stripSourceMaps()
  stripBinShims()
  scrubBuildPaths()
  repairSpawnHelpers()
  console.log(`standalone CLI tree at ${path.dirname(OUT_ROOT)}`)
}

main()
