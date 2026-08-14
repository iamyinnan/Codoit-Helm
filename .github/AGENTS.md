# AGENTS.md — GitHub Actions

This fork has no self-hosted runner pool, so the CI design differs from the upstream runbook:

- The quality gates (`node-24`, coverage, consumers, `node-compat`, Python SDK/runtime, `windows`, `windows-native`) run on **both** `push` to `master` and `pull_request` on standard hosted runners (`ubuntu-latest`, `windows-latest`, `macos-latest`); only `workflow_dispatch` benchmark suites are excluded. `windows` runs Windows Node under Wine on hosted Linux and blocks `all checks passed`; `windows-native` runs native `pwsh` on `windows-latest` and reports independently.
- The upstream self-hosted standby lanes (`serial-linux-selfhosted`, `serial-windows`) are gated behind the repository variable `CDH_CI_SELF_HOSTED_POOL == 'enabled'` and skip while it is unset. The `CDH_CI_FAILOVER_*` variables from the upstream [failover runbook](../.agents/notes/implemented/process/2026-07-26-ci-failover-runbook.md) remain but no self-hosted pool backs them.
- The `wine apt cache` job still warms the Wine cache on every master push; the pull-request `windows` job consumes it.
