/**
 * Codoit-Helm desktop shell.
 *
 * Boots the bundled `codoit` CLI (`codoit web`) as a child process on a private
 * loopback port, waits for its readiness line, and opens the URL in the app
 * window. The server dies with the app; sessions and settings live in the
 * user's real `~/.codoit` home, shared with the terminal `codoit`.
 *
 * Bundled resource layout (see package.json "extraResources"):
 *   <resources>/codoit   deployed `@codoit/cdh` install (lib/, config/, node_modules/)
 *   <resources>/node  standalone Node runtime (bin/node)
 */

const { app, BrowserWindow, Menu, shell } = require('electron')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

app.setName('Codoit-Helm')

const APP_TITLE = 'Codoit-Helm'
/** How long to wait for the server's readiness line before giving up. */
const SERVER_START_TIMEOUT_MS = 90_000
/** Grace window after SIGTERM before the child is killed. */
const SERVER_KILL_GRACE_MS = 4_000

/** Absolute paths of the bundled Node runtime and codoit entry, for dev and packaged layouts. */
function runtimePaths() {
  const base = app.isPackaged ? process.resourcesPath : __dirname
  return {
    nodeBin: path.join(base, 'node', 'bin', 'node'),
    codoitBin: path.join(base, 'codoit', 'root', 'apps', 'cli', 'lib', 'bin.js'),
  }
}

/**
 * A Finder-style launch starts with a bare PATH; restore the common Homebrew
 * and user-local entries so the agent's shell tools behave like the user's
 * terminal, and put the bundled Node last as a guaranteed fallback.
 * @param inherited - PATH already present in the app's environment.
 * @returns a merged, deduplicated PATH.
 */
function mergedPath(inherited) {
  const extras = [
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
    '/usr/local/bin',
    path.join(os.homedir(), '.local', 'bin'),
    path.join(os.homedir(), '.minimax', 'bin'),
    '/usr/bin',
    '/bin',
    '/usr/sbin',
    '/sbin',
  ]
  const parts = (inherited ?? '').split(':').filter(Boolean)
  for (const entry of extras) if (!parts.includes(entry)) parts.push(entry)
  // Bundled Node as the final fallback only.
  const nodeDir = path.join(runtimePaths().nodeBin, '..')
  if (!parts.includes(nodeDir)) parts.push(nodeDir)
  return parts.join(':')
}

/** Environment for the codoit server child: the app's env plus PATH/LANG repairs. */
function serverEnv() {
  const env = { ...process.env }
  env.PATH = mergedPath(env.PATH)
  if (!env.LANG && !env.LC_ALL) env.LANG = 'en_US.UTF-8'
  return env
}

/**
 * Boot `codoit web --host 127.0.0.1 --port 0` and resolve when its readiness
 * line prints (`codoit web: http://127.0.0.1:<port>` — the documented signal
 * that the Loader tree settled and the /api route owner is mounted).
 * @returns the child process and the canonical local URL.
 */
function startServer() {
  return new Promise((resolve, reject) => {
    const { nodeBin, codoitBin } = runtimePaths()
    const child = spawn(nodeBin, [codoitBin, 'web', '--host', '127.0.0.1', '--port', '0'], {
      cwd: os.homedir(),
      env: serverEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stderr = ''
    let settled = false
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      fn(value)
    }
    child.stdout.on('data', (chunk) => {
      const match = chunk.toString().match(/codoit web: (http:\/\/127\.0\.0\.1:\d+)/)
      if (match) finish(resolve, { child, url: match[1] })
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
    })
    child.on('error', (error) => finish(reject, error))
    child.on('exit', (code) => {
      finish(reject, new Error(`codoit server exited before it was ready (code ${code ?? 'signal'}):\n${stderr.slice(-4000)}`))
    })
    setTimeout(() => {
      finish(reject, new Error(`codoit server did not print its readiness line within ${SERVER_START_TIMEOUT_MS / 1000}s:\n${stderr.slice(-4000)}`))
    }, SERVER_START_TIMEOUT_MS)
  })
}

/** Full-screen HTML shown while the server boots, and as the error page. */
function statusPage(title, detail) {
  const escaped = String(detail ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
      background:#10141d; color:#e7eaf3; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
    main { max-width:640px; padding:40px; }
    h1 { font-size:20px; font-weight:600; margin:0 0 12px; }
    .brand { color:#4d6bfe; }
    pre { white-space:pre-wrap; font:12px/1.5 ui-monospace,Menlo,monospace; color:#9aa4b8;
      background:#171c28; border:1px solid #262d3d; border-radius:8px; padding:16px; max-height:50vh; overflow:auto; }
    .spinner { width:22px; height:22px; border:3px solid #262d3d; border-top-color:#4d6bfe;
      border-radius:50%; display:inline-block; vertical-align:-5px; margin-right:10px; animation:spin 1s linear infinite; }
    @keyframes spin { to { transform:rotate(360deg); } }
  </style></head><body><main>
    <h1><span class="brand">◆</span> Codoit-Helm</h1>
    <p><span class="spinner"></span>${escaped}</p>
  </main></body></html>`
}

let mainWindow = null
let server = null

/** Stop the codoit server: polite SIGTERM (the CLI disposes the tree, exit 0), then SIGKILL. */
function stopServer() {
  const { child } = server ?? {}
  server = null
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  try { child.kill('SIGTERM') } catch { /* already gone */ }
  setTimeout(() => {
    try { child.kill('SIGKILL') } catch { /* already gone */ }
  }, SERVER_KILL_GRACE_MS).unref()
}

/** Navigations away from the app's own origin leave the app and open the browser. */
function guardExternalNavigation(win, origin) {
  const isInternal = (url) => {
    try { return new URL(url).origin === origin } catch { return false }
  }
  win.webContents.on('will-navigate', (event, url) => {
    if (!isInternal(url)) {
      event.preventDefault()
      shell.openExternal(url)
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/u.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
}

function installMenu() {
  const template = [
    {
      label: APP_TITLE,
      submenu: [
        { role: 'about', label: `About ${APP_TITLE}` },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(!app.isPackaged ? [{ type: 'separator' }, { role: 'toggleDevTools' }] : []),
      ],
    },
    { role: 'windowMenu' },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

/** Open the app window on the running server, or the error page when boot failed. */
async function openWindow() {
  if (mainWindow !== null) return
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 620,
    title: APP_TITLE,
    backgroundColor: '#10141d',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  mainWindow.once('ready-to-show', () => mainWindow.show())
  mainWindow.on('closed', () => { mainWindow = null })

  const { nodeBin, codoitBin } = runtimePaths()
  if (!fs.existsSync(nodeBin) || !fs.existsSync(codoitBin)) {
    await mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(statusPage(
      APP_TITLE,
      'The bundled harness is missing from this build — run `npm run build` inside desktop/ first.',
    ))}`)
    return
  }

  await mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(statusPage(
    APP_TITLE, 'Starting the Codoit-Helm server…',
  ))}`)

  try {
    const started = await startServer()
    server = started
    guardExternalNavigation(mainWindow, new URL(started.url).origin)
    mainWindow.setTitle(APP_TITLE)
    await mainWindow.loadURL(started.url)
  } catch (error) {
    server = null
    await mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(statusPage(
      `${APP_TITLE} — failed to start`, error instanceof Error ? error.message : String(error),
    ))}`)
  }
}

// ---- lifecycle -----------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow !== null) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    installMenu()
    openWindow().catch((error) => {
      console.error('desktop: window boot failed:', error)
      app.quit()
    })
  })

  app.on('activate', () => {
    openWindow().catch((error) => console.error('desktop: activate failed:', error))
  })

  // Closing the window quits the app and takes the server with it.
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', stopServer)
}
