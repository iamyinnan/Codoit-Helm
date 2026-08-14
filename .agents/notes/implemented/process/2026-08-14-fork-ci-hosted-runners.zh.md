# Agent Note: fork CI 在托管 runner 上运行门禁

Status: implemented

[English](2026-08-14-fork-ci-hosted-runners.md) | 中文

## 问题

上游 CI workflow 把质量门禁限定为 `pull_request` 事件，master push 只跑两条 self-hosted 待命通道（`serial-linux-selfhosted` 跑在 `[self-hosted, linux, x64, vm-backup]`、`serial-windows` 跑在 `[self-hosted, cdh-win-ci, windows]`）外加 Wine 缓存预热。本 fork 没有任何 self-hosted runner 池，因此 master push 只会让两条待命通道永远排队并跳过全部门禁；`all checks passed` 永不运行，而默认 runner 标签（`cdh-ubuntu-24-04-16core`、`cdh-windows-2025-16core`）指向本组织并不提供的大型 runner。

## 决策

本 fork 的 `ci.yml` 改造上游设计而不是照搬：

- 门禁任务（`node-24`、`node-24-coverage`、`node-24-consumers`、`node-compat`、`python-sdk`、`python-runtime`、`windows`、`windows-native`）在 `push` 到 master 与 `pull_request` 上都运行（`if: github.event_name != 'workflow_dispatch'`），只有 benchmark 派发套件被排除。
- 它们的默认 runner 标签改为标准托管 runner：`ubuntu-latest`（Linux 门禁）、`windows-latest`（`windows-native`）；`node-compat`、Python 与 `windows` 本就使用托管 runner。覆盖率默认 worker 数从 6 降到 4，以适配 4 核托管 runner。
- 两条 self-hosted 待命通道保留上游形态，但加上守卫 `&& vars.CDH_CI_SELF_HOSTED_POOL == 'enabled'`，变量未设置时直接跳过。`CDH_CI_FAILOVER_LINUX` / `CDH_CI_FAILOVER_WINDOWS` 表达式保留，留给未来可能的池。
- `all checks passed` 采用同一事件条件，继续聚合必需门禁任务。
- `wine apt cache` 任务继续在每次 master push 预热 Wine 缓存；pull request 的 `windows` 任务（在托管 Linux 上用 Wine 跑 Windows Node）消费它。
- 节省托管分钟数：同一 ref 上的新运行会取消其前驱（`cancel-in-progress: true`）；纯文档提交（`docs/**`、`**.md`、`.agents/**`、`website/**`、`LICENSE`、`THIRD_PARTY_NOTICES.md`）通过 `paths-ignore` 跳过完整矩阵，改跑 `ci-docs.yml` 里的轻量静态门禁。触碰代码的提交即使同时改了文档，仍会跑完整矩阵。

## 考虑过的替代方案

### 为什么不保留上游 workflow 并注册 self-hosted runner？

没有可注册的 runner 机队；为单仓库 fork 搭建一套自托管设施超出这些门禁所需——托管矩阵已经覆盖全部门禁。

### 为什么不在 fork 上只保留 `pull_request` 门禁？

那样 master push 将完全没有质量信号——本 fork 直接推 master，push 时门禁才是主要证据。

### 为什么保留 failover 表达式与待命通道？

变量未设置时它们零成本，并保持上游形态可辨识，将来若搭建 self-hosted 池，唯一改变行为的就是那一行守卫。

## 后果

- 每次 master push 与每个 pull request 都会在托管 runner 上运行完整门禁矩阵；runner 分钟来自公开仓库的免费额度。
- `windows-native` 跑在 `windows-latest` 上使用原生 `pwsh`；其步骤本就同时面向托管 Windows runner 与 self-hosted 池编写，无需改动步骤。
- 托管 `ubuntu-latest` 镜像自带 `pwsh`，因此 pwsh 门控的快照通道（ACP `pwsh-tool-turn`、Web pwsh 终端卡片通道）现在也会在 Linux 上运行。基础 bundle 在非 Windows 平台上保持 `tool-pwsh` 行禁用，因此两条通道的 overlay 都以 `disabled: false` 重新启用该行，而不是插入重复行。
- 上游 failover runbook 的 `CDH_CI_FAILOVER_*` 开关在此没有池支撑；若把它们设为 `selfhosted`，任务将无限排队，本仓库绝不能这样做。

## 验证

- YAML 通过 workflow linter 的 YAML 模式解析（`node -e` + `js-yaml`）。
- master 上的 `push` run 调度全部门禁任务、跳过两条待命通道，并到达 `all checks passed`（本次变更推送后的 GitHub Actions run）。
