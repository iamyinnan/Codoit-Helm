# Codoit-Helm

English | [中文](README.zh.md)

Codoit-Helm is a plugin-based agent harness, an independent derivative of [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) (MIT, upstream commit `47f9438`). The codebase has been fully renamed to the Codoit-Helm naming: the CLI is `codoit`, npm packages are `@codoit/cdh-*`, and the user data directory is `~/.codoit`.

## Repository layout

- Everything except `desktop/` originates from the deepseek-harness snapshot
- `desktop/`: the desktop packaging project (an Electron shell that boots `codoit web`, ready to launch)

## Run

### Run from source

To run from a repository checkout:

```sh
git clone https://github.com/letsgo-yinnan/Codoit-Helm.git
cd Codoit-Helm
pnpm install
pnpm run build
pnpm codoit web
```

The command starts the Web UI, served at `http://127.0.0.1:3080` by default. See the [Web UI guide](docs/user/guide/index.md).

### Run one task headlessly

```sh
pnpm codoit --profile headless "task"   # needs DEEPSEEK_API_KEY
```

## Build the desktop app

```sh
cd desktop
npm install
npm run build   # macOS: .app / .zip / .dmg
```

## License

[MIT](LICENSE) — forked from [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) (MIT); third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

(More project documentation is in progress.)
