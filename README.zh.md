# Codoit-Helm

[English](README.md) | 中文

Codoit-Helm 是一个插件化的智能体宿主（agent harness），以 [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)（MIT，上游提交 `47f9438`）为基底的独立衍生项目。代码已全仓更名为 Codoit-Helm 命名：CLI 为 `codoit`，npm 包为 `@codoit/cdh-*`，数据目录为 `~/.codoit`。

## 仓库结构

- 除 `desktop/` 外，其余代码源自 deepseek-harness 快照
- `desktop/`：桌面端打包工程（Electron 外壳，内置 `codoit web`，打开即用）

## 运行

### 从源码运行

在仓库检出目录中运行：

```sh
git clone https://github.com/letsgo-yinnan/Codoit-Helm.git
cd Codoit-Helm
pnpm install
pnpm run build
pnpm codoit web
```

该命令启动 Web UI，默认服务于 `http://127.0.0.1:3080`。参见 [Web UI 指南](docs/user/guide/index.md)。

### 无界面执行一个任务

```sh
pnpm codoit --profile headless "task"   # needs DEEPSEEK_API_KEY
```

## 构建桌面端

```sh
cd desktop
npm install
npm run build   # macOS: .app / .zip / .dmg
```

## 许可证

[MIT](LICENSE)——派生自 [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)（MIT）；第三方依赖及其许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

（项目介绍待补充）
