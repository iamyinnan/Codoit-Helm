/**
 * Generates desktop/build/icon.icns (plus the intermediate iconset PNGs) from
 * the repo's web favicon: the whale mark in white on the DeepSeek brand blue
 * rounded square. Rasterizes the composed SVG with macOS QuickLook
 * (`qlmanage`), resizes with `sips`, and assembles the .icns with `iconutil`
 * — three tools every macOS ships, no Electron involvement.
 *
 * Usage: node scripts/gen-icons.cjs
 */

const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const DESKTOP_ROOT = path.join(__dirname, '..')
const REPO_ROOT = path.join(DESKTOP_ROOT, '..')
const BUILD_DIR = path.join(DESKTOP_ROOT, 'build')
const FAVICON_PATH = path.join(REPO_ROOT, 'apps', 'web', 'public', 'favicon.svg')

const CANVAS = 1024
const MARK_SCALE = 13 // 50-unit favicon box -> 650px mark
const MARK_SIZE = 50 * MARK_SCALE
const MARK_OFFSET = (CANVAS - MARK_SIZE) / 2
const BRAND_BLUE = '#4D6BFE'
const SIZES = [16, 32, 64, 128, 256, 512, 1024]

/** Extract the whale path's `d` attribute from the web favicon. */
function readWhalePath() {
  const svg = fs.readFileSync(FAVICON_PATH, 'utf8')
  const match = svg.match(/<path[^>]*\bd="([^"]+)"/u)
  if (!match) throw new Error(`no path element with a d attribute in ${FAVICON_PATH}`)
  return match[1]
}

/** Compose the app-icon SVG: rounded brand-blue square with the white whale. */
function composeIconSvg(whalePath) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS}" height="${CANVAS}" viewBox="0 0 ${CANVAS} ${CANVAS}">
<rect width="${CANVAS}" height="${CANVAS}" rx="${Math.round(CANVAS * 0.224)}" fill="${BRAND_BLUE}"/>
<g transform="translate(${MARK_OFFSET} ${MARK_OFFSET}) scale(${MARK_SCALE})">
<path d="${whalePath}" fill="#FFFFFF"/>
</g>
</svg>
`
}

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: 'pipe' })
}

function buildIcns() {
  fs.mkdirSync(BUILD_DIR, { recursive: true })
  const svg = composeIconSvg(readWhalePath())
  const svgPath = path.join(BUILD_DIR, 'icon.svg')
  fs.writeFileSync(svgPath, svg)

  const master = path.join(BUILD_DIR, 'icon-1024.png')
  fs.rmSync(master, { force: true })
  fs.rmSync(path.join(BUILD_DIR, 'icon.svg.png'), { force: true })
  // QuickLook writes `<input>.png` next to the input; then move it to the master.
  run('qlmanage', ['-t', '-s', String(CANVAS), '-o', BUILD_DIR, svgPath])
  fs.renameSync(path.join(BUILD_DIR, 'icon.svg.png'), master)

  const iconset = path.join(BUILD_DIR, 'icon.iconset')
  fs.rmSync(iconset, { recursive: true, force: true })
  fs.mkdirSync(iconset, { recursive: true })

  const pairs = [
    [16, 16], [16, 32], [32, 32], [32, 64], [128, 128], [128, 256],
    [256, 256], [256, 512], [512, 512], [512, 1024],
  ]
  for (const [logical, pixels] of pairs) {
    const suffix = pixels === logical ? '' : '@2x'
    const output = path.join(iconset, `icon_${logical}x${logical}${suffix}.png`)
    if (pixels === CANVAS) {
      fs.copyFileSync(master, output)
    } else {
      run('sips', ['-z', String(pixels), String(pixels), master, '--out', output])
    }
    console.log(`  icon_${logical}x${logical}${suffix}.png (${pixels}px)`)
  }

  const icnsPath = path.join(BUILD_DIR, 'icon.icns')
  fs.rmSync(icnsPath, { force: true })
  run('iconutil', ['-c', 'icns', iconset, '-o', icnsPath])
  console.log(`wrote ${icnsPath}`)
}

try {
  buildIcns()
  console.log('icon generation complete')
} catch (error) {
  console.error('icon generation failed:', error)
  process.exitCode = 1
}
