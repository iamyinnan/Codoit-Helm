# Codoit

Codoit 的开发仓库，以 [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)（MIT，提交 `47f9438`）为基底的衍生项目。

## 仓库结构

- 除 `desktop/` 外，全部为上游 deepseek-harness 的快照
- `desktop/`：桌面端打包工程（Electron 外壳，内置 `dsh web`，打开即用）

## 构建桌面端

```sh
cd desktop
npm install
npm run build   # macOS 产出 .app / .zip / .dmg
```

（项目介绍待补充）
