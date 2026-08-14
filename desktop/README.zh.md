# Codoit-Helm 桌面端

[English](README.md) | 中文

## 上游

本目录是对官方 [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) 仓库（MIT，位于本仓库根目录）的薄打包层。harness 代码、其插件架构与 Web UI 均为上游之作；`desktop/` 下的内容只是把它们封装成原生应用。通过 `git fetch upstream && git merge upstream/master` 保持同步。

[Codoit-Helm](https://github.com/letsgo-yinnan/Codoit-Helm) Web 界面的原生 macOS 桌面应用。它捆绑已构建的 `codoit` CLI、其完整运行时依赖闭包、已构建的前端产物与独立的 Node.js v24 运行时；启动时在应用内部的私有回环端口上引导 `codoit web`，并在原生窗口中打开 UI。无需终端、无需开发服务器、无需浏览器。

会话、设置与凭据存放在终端 `codoit` 使用的同一个 `~/.codoit` home 中，因此应用能看到你已有的会话与 API key。

## 构建

前置：Node ≥ 24 与 pnpm，仓库至少构建过一次（在仓库根目录执行 `pnpm install && pnpm build`）。

```sh
cd desktop
npm install        # electron + electron-builder
npm run build      # closure copy -> node runtime -> icon -> .app + zip + dmg
```

产物：`release/mac-arm64/Codoit-Helm.app`、`release/Codoit-Helm-<version>-arm64.zip` 与 `release/Codoit-Helm-<version>-arm64.dmg`。dmg 内含应用与 Applications 快捷方式，拖拽即可安装。把 `.app` 复制到 `/Applications` 后双击运行。

每次构建都会重新编译 Web 前端（`apps/web`），因此前端改动总会进入包内；编译产物库仅在其产物缺失时重建。

## 工作原理

- `scripts/copy-closure.mjs` 物化 `dist-codoit/`：它从 `apps/cli` 出发遍历仓库真实的模块解析图（生产依赖边、pnpm 共置 store 兄弟目录与 `.pnpm/node_modules` 链接农场），保留仓库相对路径复制每个可达单元，使所有内部符号链接继续解析。CLI 随后从 `dist-codoit/root/apps/cli/lib/bin.js` 运行，与从检出目录运行完全一致。这里不能使用 `pnpm deploy`：旧模式会漏掉传递依赖，注入模式则需要修改 workspace 配置。
- `main.cjs` 以用户 home 为工作目录启动 `<resources>/node/bin/node <resources>/codoit/root/apps/cli/lib/bin.js web --host 127.0.0.1 --port 0`，等待 `codoit web: http://127.0.0.1:<port>` 就绪行，并在窗口中加载它。退出应用会 SIGTERM 服务器（CLI 释放其插件树并以 0 退出）。
- `scripts/build.mjs` 编排：仓库构建检查 → 闭包复制 → 下载 Node.js v24 darwin-arm64 → 图标生成（`scripts/gen-icons.cjs`，QuickLook SVG 栅格化 + `iconutil`）→ `electron-builder`（`.app` + zip + dmg，ad-hoc 代码签名）。
- 端口始终由系统分配（`--port 0`），因此应用不会与终端中已运行的 `codoit web` 冲突，并通过单实例锁阻止多开。

## 备注

- 应用继承其启动时的环境。存放在 `~/.codoit`（`.credentials.yaml`）下的凭据可从 Finder 启动时生效；仅存在于 shell 的 `DEEPSEEK_API_KEY` 导出则不行——请把 key 放入 `~/.codoit/.env`。
- 服务器的工作目录是你的 home 目录。UI 的工作区选择器会按会话更改它。
- 卸载：删除应用即可；数据仍留在 `~/.codoit`。
