# Agent Note: Codoit-Helm product rename ledger

Status: implemented

English | [中文](2026-08-14-codoit-helm-repository-rename.zh.md)

## Problem

This repository is a derivative of deepseek-harness (MIT, upstream commit `47f9438`) that ships under its own product name, Codoit-Helm. The upstream name appeared in 3,600+ files: the CLI, npm scope and package prefixes, user data directory, environment variables, Python packages, SDK wire identity, desktop bundle identity, documentation, CI, and the generated catalogs. Every survivor of the old name would leak the wrong product identity into a CLI session, a `package.json`, a PyPI wheel, a session log, or a doc page.

This decision renames the product surface. It changes names only: package responsibilities, service boundaries, behavior, defaults, data models, and the upstream fork base stay the same.

## Decision

The repository uses every current name in this ledger. Each renamed family has one vocabulary: its directory, npm package name, imports, Cordis plugin name, `ctx` key, public types, configuration, tests, fixtures, examples, generated references, and current documentation use the current name. The repository rejects the old name.

| Family | Former | Current |
|---|---|---|
| Product display name | DeepSeek Harness | Codoit-Helm |
| CLI command | `dsh` | `codoit` |
| npm scope | `@deepseek-ai` | `@codoit` |
| npm package prefix | `dsh-` | `cdh-` |
| Vendored Cordis scope | `@deepseek-ai/cordis` (+ plugin/cosmokit/schemastery families) | `@codoit/cordis` (+ same suffixes) |
| User data directory | `~/.dsh` | `~/.codoit` |
| Home environment variable | `DSH_HOME` | `CDH_HOME` |
| Environment variable prefix | `DSH_` | `CDH_` |
| Workspace project marker | `.dsh-project` | `.codoit-project` |
| Python SDK package | `deepseek_harness` module, `deepseek-harness-sdk` | `codoit_helm` module, `codoit-helm-sdk` |
| Python runtime package | `deepseek_harness_runtime` module, `deepseek-harness-runtime-bin` | `codoit_helm_runtime` module, `codoit-helm-runtime-bin` |
| SDK wire identity | `deepseek-harness-sdk-runtime` | `codoit-helm-sdk-runtime` |
| Desktop bundle | `deepseek-harness-desktop`, appId `ai.deepseek.harness.desktop` | `codoit-helm-desktop`, appId `dev.codoit.helm` |
| tsdown CSS virtual prefix | `\0dsh-css:` | `\0cdh-css:` |
| Documentation anchor slug | `deepseek-aidsh-*` | `codoitcdh-*` (from `githubSlug('@codoit/cdh-*')`) |
| Version line | upstream `0.1.0-rc.*` | independent `0.1.0` |
| Web mark | upstream whale favicon | Codoit-Helm helmet mark (`apps/web/public/favicon.svg`, reused by the website and the desktop icon generator) |

Internal camelCase identifiers follow the product word (`dshHome` → `codoitHome`, `dshBin` → `codoitBin`); the `cdh-` prefix applies to kebab-case package and plugin vocabulary. The JSDoc scope-scan tag is `@codoitScopeScan`.

### Explicit non-renames

- **DeepSeek LLM provider integration** stays DeepSeek: `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `api.deepseek.com`, `deepseek-chat` / `deepseek-reasoner` model names, the `cdh-llm-deepseek` and `cdh-web-search-deepseek` packages, and the DeepSeek onboarding surfaces. These name a functional vendor, not the product.
- **Upstream attribution** stays: the MIT `LICENSE`, the `THIRD_PARTY_NOTICES.md` entries for upstream packages, and the "forked from deepseek-ai/deepseek-harness" links in the root and desktop READMEs.
- **Frozen upstream history** stays: every note under `.agents/notes/archived/` keeps its original name and content, and active files still link into it under its original `dsh-*` filenames. The `.agents/notes/implemented/` and `.agents/notes/proposed/` trees follow the repository's own rule — an implemented note stays current with what shipped — so their names and code samples moved to the Codoit-Helm vocabulary together with the code, and archived notes alone remain the sealed upstream record.
- **Other vendors** keep their names: `pi-ai`, E2B, Exa, Perplexity, Claude Code, Codex, MCP.

## Verification

- `pnpm install` succeeds and relinks every workspace package under `@codoit`.
- `pnpm run typecheck` passes on the host and client faces.
- All generated catalogs regenerate (`gen-doc-graphs`, `gen-config-catalog`, `gen-tool-catalog`, `gen-cordis-catalog`, `gen-client-catalog`, `gen-cordis-inspect-catalog`, `gen-persistence-catalog`, `gen-module-graph`, `gen-scoped-events`, `gen-third-party-notices`) with the current names; two generator prefilter regexes had literal `@deepseek-ai/…` module names with escaped slashes that the textual pass could not reach and were fixed by hand (`scripts/cordis-walk.ts`, `scripts/slot-walk.ts`).
- `pnpm run test`, `pnpm run lint`, `pnpm run hygiene`, `pnpm run doc-sync`, and the snapshot suites pass.
- The desktop package rebuilds with the helmet icon and the `Codoit-Helm` product name.

## Alternatives considered

### Why not keep the internal identifiers and rebrand only the visible surface?

Brand layering (keep `dsh`, `@deepseek-ai/dsh-*`, `~/.dsh`) would keep upstream merges cheap, but the product owner decided Codoit-Helm is a new agent host whose full naming must change: every surviving `dsh` would leak the old identity into a CLI session, a package manifest, a session log, or a PyPI wheel. The one-time merge-conflict cost is accepted as the price of a clean product.

### Why not a `@codoit/codoit-*` or `@codoit-helm/*` package prefix?

The `cdh-` prefix keeps a one-to-one mechanical mapping from `dsh-`, so every package, import, plugin id, and catalog anchor moves in lockstep with a single rule per token family. A full `codoit-` prefix adds characters without information, and a `codoit-helm` scope conflates the scope with the product display name.

### Why is the CLI `codoit` instead of `cdh`?

The command is the product name: `codoit web`, `codoit headless`, `codoit --profile` read as Codoit-Helm invocations. `cdh` stays the internal package-prefix abbreviation.

### Why `~/.codoit` instead of `~/.cdh`?

The data directory carries the product name the desktop app, docs, and UI describe; abbreviating it would split one vocabulary across two spellings.

### Why not migrate existing `~/.dsh` data?

Codoit-Helm starts as a fresh product with no compatibility promise (the pre-release stance). A migration path would be a compatibility shim for a consumer base that does not exist yet; the old tree is left in place untouched.

### Why keep the DeepSeek provider integration under the DeepSeek name?

`DEEPSEEK_API_KEY`, the model names, and the API endpoints are the vendor's own protocol identifiers; renaming them would break the integration without product gain. The onboarding and model editors present DeepSeek as one selectable provider.

### Why keep the upstream Agent Notes under their original names?

Archived notes are sealed history and implemented notes stay upstream's decision records; rewriting them would falsify history. Active files outside the notes tree keep linking into them under the original filenames.

## Consequences

- Session data and credentials do not migrate: the new `~/.codoit` home starts fresh. The old `~/.dsh` tree is neither read nor deleted.
- Upstream merges now conflict across the renamed surface; the rename is a one-time cost paid once, and later upstream syncs re-apply via the same mechanical mapping rather than per-file merges.
- The user's worktree git config previously pointed `core.hooksPath` at another checkout's hooks; it is removed so the repository's own lefthook hooks install. The `dsh-translation-pairing` merge driver is renamed `cdh-translation-pairing` together with `.gitattributes`.
- The product gains one unambiguous name across every surface: `codoit` commands, `@codoit/cdh-*` packages, `~/.codoit` data, `Codoit-Helm` branding, and one helmet mark.

## Context

The upstream repository's own rename discipline is [the naming-contract note](2026-08-11-repository-naming-contract-and-rename-ledger.md); this decision applies the same ledger method to the product-level names that upstream's ledger deliberately did not own.
