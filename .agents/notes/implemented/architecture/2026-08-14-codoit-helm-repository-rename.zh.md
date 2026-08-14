# Agent Note: Codoit-Helm 产品改名清单

Status: implemented

[English](2026-08-14-codoit-helm-repository-rename.md) | 中文

## 问题

本仓库是 deepseek-harness（MIT，上游提交 `47f9438`）的衍生项目，以独立产品名 Codoit-Helm 发布。上游名称出现在 3600+ 个文件中：CLI、npm 作用域与包前缀、用户数据目录、环境变量、Python 包、SDK 线身份、桌面打包身份、文档、CI 以及各类生成目录。旧名的任何残留都会把错误的产品身份带进 CLI 会话、`package.json`、PyPI 轮子、会话日志或文档页面。

本决策只改产品面命名：包职责、服务边界、行为、默认值、数据模型与上游基底全部保持不变。

## 决策

仓库使用本清单中的全部现名。每个改名家族只有一套词汇：目录、npm 包名、导入、Cordis 插件名、`ctx` 键、公共类型、配置、测试、fixture、示例、生成引用与现行文档统一使用现名。仓库拒绝旧名。

| 家族 | 旧名 | 现名 |
|---|---|---|
| 产品显示名 | DeepSeek Harness | Codoit-Helm |
| CLI 命令 | `dsh` | `codoit` |
| npm 作用域 | `@deepseek-ai` | `@codoit` |
| npm 包前缀 | `dsh-` | `cdh-` |
| 内置 Cordis 作用域 | `@deepseek-ai/cordis`（及 plugin/cosmokit/schemastery 家族） | `@codoit/cordis`（后缀不变） |
| 用户数据目录 | `~/.dsh` | `~/.codoit` |
| Home 环境变量 | `DSH_HOME` | `CDH_HOME` |
| 环境变量前缀 | `DSH_` | `CDH_` |
| 工作区项目标记 | `.dsh-project` | `.codoit-project` |
| Python SDK 包 | `deepseek_harness` 模块、`deepseek-harness-sdk` | `codoit_helm` 模块、`codoit-helm-sdk` |
| Python 运行时包 | `deepseek_harness_runtime` 模块、`deepseek-harness-runtime-bin` | `codoit_helm_runtime` 模块、`codoit-helm-runtime-bin` |
| SDK 线身份 | `deepseek-harness-sdk-runtime` | `codoit-helm-sdk-runtime` |
| 桌面打包 | `deepseek-harness-desktop`、appId `ai.deepseek.harness.desktop` | `codoit-helm-desktop`、appId `dev.codoit.helm` |
| tsdown CSS 虚拟前缀 | `\0dsh-css:` | `\0cdh-css:` |
| 文档锚点 slug | `deepseek-aidsh-*` | `codoitcdh-*`（来自 `githubSlug('@codoit/cdh-*')`） |
| 版本线 | 上游 `0.1.0-rc.*` | 独立 `0.1.0` |
| Web 标记 | 上游鲸鱼 favicon | Codoit-Helm 头盔标记（`apps/web/public/favicon.svg`，网站与桌面图标生成器复用） |

内部小驼峰标识符跟随产品词（`dshHome` → `codoitHome`、`dshBin` → `codoitBin`）；`cdh-` 前缀用于 kebab-case 包与插件词汇。JSDoc 作用域扫描标签为 `@codoitScopeScan`。

### 明确不改名

- **DeepSeek LLM 供应商集成**保持 DeepSeek：`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`api.deepseek.com`、`deepseek-chat` / `deepseek-reasoner` 模型名、`cdh-llm-deepseek` 与 `cdh-web-search-deepseek` 包、DeepSeek 引导界面。它们命名的是功能性供应商，不是产品。
- **上游归属**保持不变：MIT `LICENSE`、`THIRD_PARTY_NOTICES.md` 中上游包的条目、根 README 与桌面 README 中「派生自 deepseek-ai/deepseek-harness」的链接。
- **冻结的上游历史**保持不变：`.agents/notes/archived/` 下的全部笔记保留原名与原内容，活动文件仍以原 `dsh-*` 文件名链接到它们。`.agents/notes/implemented/` 与 `.agents/notes/proposed/` 两棵树遵循仓库自身规则——implemented 笔记保持与已交付现实一致——因此它们的文件名与代码示例随代码一起迁入 Codoit-Helm 词汇，只有 archived 笔记作为封存的上游记录保留原样。
- **其他供应商**保留其名：`pi-ai`、E2B、Exa、Perplexity、Claude Code、Codex、MCP。

## 验证

- `pnpm install` 成功并把全部 workspace 包重链接到 `@codoit` 之下。
- `pnpm run typecheck` 在 host 与 client 两个编译面上通过。
- 全部生成目录以现名重新生成（`gen-doc-graphs`、`gen-config-catalog`、`gen-tool-catalog`、`gen-cordis-catalog`、`gen-client-catalog`、`gen-cordis-inspect-catalog`、`gen-persistence-catalog`、`gen-module-graph`、`gen-scoped-events`、`gen-third-party-notices`）；两个生成器的预过滤正则里含有带转义斜杠的字面量 `@deepseek-ai/…` 模块名，文本替换无法触达，已手工修复（`scripts/cordis-walk.ts`、`scripts/slot-walk.ts`）。
- `pnpm run test`、`pnpm run lint`、`pnpm run hygiene`、`pnpm run doc-sync` 及快照套件通过。
- 桌面包以头盔图标与 `Codoit-Helm` 产品名重建成功。

## 考虑过的替代方案

### 为什么不在内部保留旧标识、只改可见面？

品牌分层（保留 `dsh`、`@deepseek-ai/dsh-*`、`~/.dsh`）能让上游合并保持廉价，但产品负责人决定 Codoit-Helm 是一个新智能体宿主，命名必须全部更换：任何残留的 `dsh` 都会把旧身份泄漏进 CLI 会话、包清单、会话日志或 PyPI 轮子。一次性合并冲突成本被接受为干净产品的代价。

### 为什么不用 `@codoit/codoit-*` 或 `@codoit-helm/*` 包前缀？

`cdh-` 前缀保持与 `dsh-` 的一一机械映射，每个包、导入、插件 id 与目录锚点按 token 家族用一条规则同步移动。完整 `codoit-` 前缀增加字符但不增加信息，`codoit-helm` 作用域则把作用域与产品显示名混为一谈。

### 为什么 CLI 是 `codoit` 而不是 `cdh`？

命令就是产品名：`codoit web`、`codoit headless`、`codoit --profile` 读起来就是 Codoit-Helm 的调用。`cdh` 保留为内部包前缀缩写。

### 为什么是 `~/.codoit` 而不是 `~/.cdh`？

数据目录携带桌面应用、文档与 UI 描述的产品名；缩写会让同一套词汇分裂成两种拼写。

### 为什么不迁移现有 `~/.dsh` 数据？

Codoit-Helm 以全新产品起步，无兼容承诺（预发布立场）。迁移路径是为尚不存在的消费者准备的兼容层；旧目录原样保留、不触碰。

### 为什么 DeepSeek 供应商集成保留 DeepSeek 名？

`DEEPSEEK_API_KEY`、模型名与 API 端点是供应商自己的协议标识；改名会破坏集成且无产品收益。引导页与模型编辑器把 DeepSeek 呈现为一个可选择的供应商。

### 为什么上游 Agent Notes 保留原名？

归档笔记是封存的历史，implemented 笔记是上游的决策记录；改写它们等于篡改历史。笔记树之外的活动文件仍以原文件名链接到它们。

## 后果

- 会话数据与凭据不迁移：新 `~/.codoit` home 全新开始；旧 `~/.dsh` 树既不读取也不删除。
- 上游合并将在改名面上全面冲突；改名是一次性成本，后续上游同步以同一套机械映射重放，而非逐文件合并。
- 用户 worktree 的 git 配置曾把 `core.hooksPath` 指向另一个 checkout 的 hooks，现已移除，改由本仓库自己的 lefthook hooks 安装。`dsh-translation-pairing` 合并驱动与 `.gitattributes` 一起更名为 `cdh-translation-pairing`。
- 产品在每个面上获得唯一名称：`codoit` 命令、`@codoit/cdh-*` 包、`~/.codoit` 数据、`Codoit-Helm` 品牌与同一个头盔标记。

## 背景

上游仓库自身的改名纪律见[命名约定笔记](2026-08-11-repository-naming-contract-and-rename-ledger.md)；本决策把同样的清单方法应用到上游清单刻意不拥有的产品级命名上。
