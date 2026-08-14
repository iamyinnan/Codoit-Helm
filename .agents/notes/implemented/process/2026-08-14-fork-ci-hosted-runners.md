# Agent Note: Fork CI runs the gates on hosted runners

Status: implemented

English | [中文](2026-08-14-fork-ci-hosted-runners.zh.md)

## Problem

The upstream CI workflow keeps the quality gates `pull_request`-only and reserves master pushes for two self-hosted standby lanes (`serial-linux-selfhosted` on `[self-hosted, linux, x64, vm-backup]`, `serial-windows` on `[self-hosted, cdh-win-ci, windows]`) plus the Wine cache warm-up. This fork has no self-hosted runner pool, so a master push could only queue the two standby lanes forever and skip every gate; the `all checks passed` verdict never ran, and the default runner labels (`cdh-ubuntu-24-04-16core`, `cdh-windows-2025-16core`) name larger runners this organization does not provision.

## Decision

The fork's `ci.yml` adapts the upstream design instead of keeping it:

- The gate jobs (`node-24`, `node-24-coverage`, `node-24-consumers`, `node-compat`, `python-sdk`, `python-runtime`, `windows`, `windows-native`) run on `push` to `master` and on `pull_request` (`if: github.event_name != 'workflow_dispatch'`), so the benchmark dispatch suites stay the only excluded event.
- Their default runner labels become standard hosted runners: `ubuntu-latest` (Linux gates), `windows-latest` (`windows-native`), with `node-compat`, Python, and `windows` already on hosted runners. The coverage default worker count drops from 6 to 4 to fit the 4-core hosted runner.
- The two self-hosted standby lanes keep their upstream shape but gain the guard `&& vars.CDH_CI_SELF_HOSTED_POOL == 'enabled'`, so they skip while the repository variable is unset. The `CDH_CI_FAILOVER_LINUX` / `CDH_CI_FAILOVER_WINDOWS` expressions stay in place for a future pool.
- `all checks passed` follows the same event condition and keeps aggregating the required gate jobs.
- The `wine apt cache` job keeps warming the Wine cache on master pushes; the pull-request `windows` job (Windows Node under Wine on hosted Linux) consumes it.
- Hosted minutes are conserved: every run on the same ref cancels its predecessor (`cancel-in-progress: true`), and documentation-only pushes (`docs/**`, `**.md`, `.agents/**`, `website/**`, `LICENSE`, `THIRD_PARTY_NOTICES.md`) skip the full matrix via `paths-ignore` and run the lightweight static gates in `ci-docs.yml` instead. A commit touching code still runs the full matrix even when it also edits docs.

## Alternatives considered

### Why not keep the upstream workflow and register self-hosted runners?

There is no runner fleet to register, and standing one up for a single-repository fork is more infrastructure than the gates need: the hosted matrix covers every gate.

### Why not run the gates `pull_request`-only on the fork?

Master pushes would then carry no quality signal at all — the fork pushes directly to master, so push-time gates are the primary evidence.

### Why keep the failover expressions and the standby lanes?

They cost nothing while the variable is unset, and they keep the upstream shape recognizable if a self-hosted pool is ever provisioned; the standalone guard is the one line that changes their behavior.

## Consequences

- Every master push and every pull request now runs the complete gate matrix on hosted runners; runner minutes are GitHub's public-repository free tier.
- `windows-native` runs on `windows-latest` with native `pwsh`; its steps were written for a hosted Windows runner as well as the self-hosted pool, so no step changes were needed.
- The hosted `ubuntu-latest` image ships `pwsh`, so the pwsh-gated snapshot lanes (ACP `pwsh-tool-turn`, the web pwsh terminal-card lane) now run on Linux too. The base bundle keeps the `tool-pwsh` row disabled outside Windows, so both lanes' overlays re-enable it with `disabled: false` instead of inserting a duplicate row.
- The upstream failover runbook's `CDH_CI_FAILOVER_*` switches have no pool behind them here; setting them to `selfhosted` would queue jobs indefinitely and must not be done on this repository.

## Verification

- YAML parses under the workflow linter's YAML mode (`node -e` with `js-yaml`).
- The `push` run on master schedules every gate job, skips the two standby lanes, and reaches `all checks passed` (GitHub Actions run after the push of this change).
