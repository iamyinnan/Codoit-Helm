# Codoit-Helm Desktop

English | [中文](README.zh.md)

## Upstream

This directory is a thin packaging layer over the official
[deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)
repository (MIT), which lives at the repository root. The harness code,
its plugin architecture, and its web UI are upstream's work; everything
under `desktop/` only wraps them into a native app. Keep the two in sync
with `git fetch upstream && git merge upstream/master`.

A native macOS desktop app for the [Codoit-Helm](https://github.com/letsgo-yinnan/Codoit-Helm) web surface. It bundles the built `codoit` CLI, its full runtime dependency closure, the built frontend dist, and a standalone Node.js v24 runtime; on launch it boots `codoit web` on a private loopback port inside the app and opens the UI in a native window. No terminal, no dev server, no browser.

Sessions, settings, and credentials live in the same `~/.codoit` home your terminal `codoit` uses, so the app sees your existing sessions and API key.

## Build

Prereqs: Node ≥ 24 and pnpm, the repository built once (`pnpm install && pnpm build` at the repository root).

```sh
cd desktop
npm install        # electron + electron-builder
npm run build      # closure copy -> node runtime -> icon -> .app + zip + dmg
```

Output: `release/mac-arm64/Codoit-Helm.app`, `release/Codoit-Helm-<version>-arm64.zip`, and `release/Codoit-Helm-<version>-arm64.dmg`. The dmg contains the app plus an Applications shortcut; drag to install. Copy the `.app` to `/Applications` and double-click.

Every build recompiles the web frontend (`apps/web`), so frontend edits always land in the package; the compiled library is rebuilt only when its artifacts are missing.

## How it works

- `scripts/copy-closure.mjs` materializes `dist-codoit/`: it walks the repository's real module-resolution graph starting at `apps/cli` (production dependency edges plus pnpm's co-located store siblings and the `.pnpm/node_modules` link farm) and copies every reachable unit preserving repository-relative paths, so every internal symlink keeps resolving. The CLI then runs from `dist-codoit/root/apps/cli/lib/bin.js` exactly as it does from the checkout. `pnpm deploy` cannot be used here: legacy mode omits transitive dependencies, and injected mode needs workspace config changes.
- `main.cjs` spawns `<resources>/node/bin/node <resources>/codoit/root/apps/cli/lib/bin.js web --host 127.0.0.1 --port 0` with the user's home as cwd, waits for the `codoit web: http://127.0.0.1:<port>` readiness line, and loads it in the window. Quitting the app SIGTERMs the server (the CLI disposes its plugin tree and exits 0).
- `scripts/build.mjs` orchestrates: repo build check → closure copy → Node.js v24 darwin-arm64 download → icon generation (`scripts/gen-icons.cjs`, QuickLook SVG rasterization + `iconutil`) → `electron-builder` (`.app` + zip + dmg, ad-hoc codesigned).
- The port is always OS-assigned (`--port 0`), so the app never collides with a `codoit web` already running in a terminal, and multiple instances are prevented by a single-instance lock.

## Notes

- The app inherits the environment it was launched with. Credentials stored under `~/.codoit` (`.credentials.yaml`) work from Finder; shell-only `DEEPSEEK_API_KEY` exports do not — put the key in `~/.codoit/.env` instead.
- The server's working directory is your home directory. The UI's workspace picker changes it per session.
- Uninstall: delete the app; data stays in `~/.codoit`.
