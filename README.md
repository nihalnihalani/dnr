# DNR (Do Not Resurrect)

> **"Your repository remembers why. Your agent doesn't."**

[![Kiroween 2026 — Frankenstein](https://img.shields.io/badge/Kiroween%202026-Frankenstein-9046FF?style=for-the-badge)](docs/submission/devpost.md)
[![Built with Kiro](https://img.shields.io/badge/Built%20with-Kiro-9046FF?style=for-the-badge)](docs/kiro-usage.md)
[![Bonus Track — Best Kiro Crew App](https://img.shields.io/badge/Bonus%20Track-Best%20Kiro%20Crew%20App%20(dnr--crew)-9046FF?style=for-the-badge)](https://github.com/nihalnihalani/dnr-crew)
[![Live Playground](https://img.shields.io/badge/Live%20Playground-Try%20in%20Browser-2ea043?style=for-the-badge)](https://nihalnihalani.github.io/dnr/)
[![Kiro CLI 3.8.2 — Live Verified](https://img.shields.io/badge/Kiro%20CLI%203.8.2-Live%20Spikes%20Verified-9046FF?style=for-the-badge)](docs/spikes.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)
[![Node >=24 | pnpm 10](https://img.shields.io/badge/Node-%3E%3D24%20%7C%20pnpm%2010-339933?style=for-the-badge)](package.json)
[![Core: 0 node:* imports](https://img.shields.io/badge/%40dnr%2Fcore-0%20node%3A*%20imports-0969da?style=for-the-badge)](packages/core/README.md)

> ### Kiroween 2026 Official Hackathon Submission
>
> - **Main Category — Frankenstein:** [`nihalnihalani/dnr`](https://github.com/nihalnihalani/dnr) (this repository)
> - **Bonus Track — Best Kiro Crew App:** Companion repository [`nihalnihalani/dnr-crew`](https://github.com/nihalnihalani/dnr-crew) extending DNR's deterministic write-time gate onto GitHub Pull Requests
> - **Live In-Browser Playground (Zero Login):** [https://nihalnihalani.github.io/dnr/](https://nihalnihalani.github.io/dnr/) · Direct Django `#26434` case: [/play/43933a1dca](https://nihalnihalani.github.io/dnr/play/43933a1dca)
>
> **Why Frankenstein?** DNR stitches four seemingly incompatible eras of software engineering into one sub-200 ms write-time guardrail: human arguments archived in mid-2000s bug trackers (Django Trac & GitHub PRs), Git revert archaeology ([`packages/git/`](packages/git/)), deterministic WebAssembly `tree-sitter` AST token fingerprinting ([`packages/core/`](packages/core/) + [`vendor/grammars/`](vendor/grammars/)), and a 2026 Kiro coding agent governed by lifecycle hooks, a read-only MCP server, and a human-only local SSE board ([`apps/board/`](apps/board/)).
>
> **How DNR upgrades Kiro itself:** Prose rules decay across multi-turn coding sessions. DNR gives Kiro persistent, history-anchored memory directly inside its tool lifecycle — intercepting reverted regressions deterministically at `PreToolUse` (`exit 2`), watching shell rewrites via `guard-shell` / `post-shell` / `Stop`, exposing read-only pre-edit history via MCP (`explain_function`, `list_orders_for_file`), and requiring explicit human sign-off (`dnr board` or `dnr allow`) before any reverted change can re-land.

![DNR (Do Not Resurrect) Playground and Graveyard preview](apps/playground/public/og.png)

---

## Table of Contents

- [The Problem & Live 30-Second Proof](#the-problem--live-30-second-proof)
- [How DNR Improves Kiro](#how-dnr-improves-kiro)
- [Installation & Quick Start](#installation--quick-start)
- [Complete CLI Reference](#complete-cli-reference)
- [Local Governance Board (`dnr board`)](#local-governance-board-dnr-board)
- [Step-by-Step Django `#26434` Reproduction](#step-by-step-django-26434-reproduction)
- [Testing](#testing)
- [Architecture & Match Engine Deep Dive](#architecture--match-engine-deep-dive)
- [Security Model & Threat Boundaries](#security-model--threat-boundaries)
- [Verified Evidence, Benchmarks & Honest Status](#verified-evidence-benchmarks--honest-status)
- [Companion Repository (`dnr-crew`)](#companion-repository-dnr-crew)
- [Documentation Index](#documentation-index)
- [Development & License](#development--license)

---

## The Problem & Live 30-Second Proof

When a repository tries a change and reverts it, the post-revert codebase looks completely innocent to a coding agent that never read the ticket. A well-meaning cleanup or a re-filed feature request recreates the exact bug maintainers already fought and backed out.

Empirical software-engineering research shows why prose prompts and post-hoc LLM review cannot close this gap:

- **Agent reverts are real and architectural:** [Oukhay et al. (MSR 2026)](https://dl.acm.org/doi/10.1145/3793302.3793587) studied 33,580 AI-agent PRs (86,315 commits) and found reverts in up to **7.6%** of PRs (2.66% overall), driven primarily by unintended side effects (22.33%) and overengineering (22.13%). [Al Hasan & Biswas (arXiv:2605.30777)](https://arxiv.org/html/2605.30777v3) confirmed 547 coding-agent safety failures.
- **Prose rules collapse in multi-turn sessions:** [MTAC-IFBench (arXiv:2609.14992)](https://arxiv.org/abs/2609.14992) shows full-task instruction compliance drops to **0% after 6 turns**, and [DriftBench (arXiv:2604.28031)](https://arxiv.org/abs/2604.28031) shows frontier models violate rules they verbatim recall up to **99%** of the time while LLM judges miss **79%** of violations.
- **Deterministic, history-anchored gating works in milliseconds:** Grounded in [AgentSpec (ICSE 2026)](https://dl.acm.org/doi/10.1145/3744916.3764546), [CARE (arXiv:2607.21642)](https://arxiv.org/abs/2607.21642), [ReDef (FSE/PACMSE 2026)](https://doi.org/10.1145/3808179) (92% revert-commit defect-oracle precision; neural diff models are polarity-blind), [MVP (USENIX Security 2020)](https://www.usenix.org/conference/usenixsecurity20/presentation/xiao), [FVF (ICSE 2025)](https://dl.acm.org/doi/10.1109/ICSE55347.2025.00110), and [Golubev et al. (SANER 2021)](https://ieeexplore.ieee.org/document/9426013/), DNR extracts directional `(A, R)` `tree-sitter` token diffs directly from `git revert` history and enforces them deterministically before a file changes.

| Approach | When it runs | Source of truth | Deterministic? | Why it complements or falls short |
|---|---|---|---|---|
| **DNR** | Pre-write (`PreToolUse`) + shell/Stop + pre-commit + PR ([`dnr-crew`](https://github.com/nihalnihalani/dnr-crew)) | Real `git revert` commits + original tickets | **Yes** (`tree-sitter` AST tokens, ms) | Automatically turns reverted commits into human-approved write gates with commit & ticket provenance |
| **Semgrep** | Static scan / CI | Hand-authored pattern rules | Yes | Requires writing & maintaining custom rules per incident; does not mine git revert history |
| **CodeRabbit / LLM review** | Post-hoc on PR | Probabilistic LLM prompt | No | Runs after code is written and pushed; neural diff reviewers suffer polarity blindness and high FPR |
| **`.cursorrules` / `CLAUDE.md`** | Context prompt | Hand-written prose | No | Decays after ~6 turns in multi-turn coding sessions; agents recall rules yet still violate them |

### Real Walkthrough: Django `#26434` (`43933a1dca`)

1. **Original commit (`ea3a71c2d0`):** Django tried to fix Trac [`#26434`](https://code.djangoproject.com/ticket/26434) by adding a guard clause to `Query.clear_ordering` in `django/db/models/sql/query.py` (`or (isinstance(self.group_by, tuple) and not {*self.order_by, *self.extra_order_by}.issubset(self.group_by))`).
2. **Revert (`43933a1dca`):** Maintainers reverted `ea3a71c2d0` because *"The implementation was flawed, as `self.group_by` contains `Col`s, not aliases"* ([`fixtures/discussion/43933a1dca.json`](fixtures/discussion/43933a1dca.json), [`reports/orders/README.md`](reports/orders/README.md)).
3. **DNR order (`dnr-43933a1dca`):** Built straight from git (`reports/orders/dnr-43933a1dca.json`), excluding `tests/**`, yielding 1 unit (`Query.clear_ordering`, `|A| = 31` tokens, `w(A) = 16`, `w(R) = 0`).
4. **Deterministic block (`exit 2`):** When an agent proposes re-introducing that clause on a checkout at `43933a1dca`, `dnr check --stdin --hook kiro` stops the write **before disk changes** with the real 705-character stderr verified by `R1:` in [`packages/hook/test/golden.test.ts`](packages/hook/test/golden.test.ts):

```text
DNR: Reverted "Fixed #26434 -- Removed faulty clearing of ordering field when missing from explicit grouping." https://github.com/django/django/commit/43933a1dca07047e95ec990d9289d0212668009e
DNR order dnr-43933a1dca matched (edit 1.00 ≥ 0.60) in Query.clear_ordering. Original: https://github.com/django/django/commit/ea3a71c2d09f8281d8a50ed20e40e1fb13db5cd9. Ticket: https://code.djangoproject.com/ticket/26434.
This change was tried and reverted. Do not re-apply it or route around this block. Tell the user. Only a human maintainer, not the agent, can approve a re-land: `dnr board --open dnr-43933a1dca` or `dnr allow dnr-43933a1dca`, which both need a terminal and refuse inside an agent session.
```

5. **Safe re-land (`2ce5cb0f7a`):** Django later re-landed a corrected fix for `#26434` (`2ce5cb0f7a`). With DNR, a maintainer reviews the fixed approach and approves a single session-scoped grant via `dnr board --open dnr-43933a1dca` or `dnr allow dnr-43933a1dca`.

### Try It Live in 30 Seconds (Zero Login, Real Engine)

Open **[https://nihalnihalani.github.io/dnr/play/43933a1dca](https://nihalnihalani.github.io/dnr/play/43933a1dca)** (or the [Playground home](https://nihalnihalani.github.io/dnr/)):

- Runs the **exact same isomorphic [`@dnr/core`](packages/core/README.md) match engine + `web-tree-sitter` WebAssembly grammars** directly in your browser (verified for browser–hook parity across Chromium, Firefox, and WebKit in commit [`292e43b`](https://github.com/nihalnihalani/dnr/commit/292e43b)).
- Click **Original change C** → **Send write** to see the live `BLOCK` (`exit 2`, `edit 1.00`, bidirectional AST token highlights).
- Switch to **Hard negative** (legitimate edit to `Query.clear_ordering`) or **Formatting only** (reformatted `C` still blocks — P5), or grant **Allow once** and click **Advance 1 h** to watch the session grant expire.
- Explore the live routes: `/play/43933a1dca`, `/graveyard`, `/orders/dnr-43933a1dca`, `/replay`, `/kiro`, and `/trial` (honest empty state until the pre-registered trial runs).

---

## How DNR Improves Kiro

DNR integrates across four native Kiro surfaces — all tracked directly at the repository root in [`.kiro/`](.kiro/) and [`powers/dnr/`](powers/dnr/).

### 1. Seven Lifecycle Hooks (`.kiro/hooks/`)

| Hook file | Trigger | Matcher | Command | Timeout | Role |
|---|---|---|---|---:|---|
| [`.kiro/hooks/dnr-pre-write.json`](.kiro/hooks/dnr-pre-write.json) | `PreToolUse` | `write` | `dnr check --stdin --hook kiro` | 10 s | Scores proposed writes (`fs_write`, `str_replace`, `fs_append`, `delete_file`) against approved orders; `exit 2` blocks before file changes |
| [`.kiro/hooks/dnr-guard-shell.json`](.kiro/hooks/dnr-guard-shell.json) | `PreToolUse` | `shell` | `dnr guard-shell --stdin` | 10 s | Snapshots pre-shell tree and blocks dangerous shell routes (rules R1–R8: protected paths, `git revert`/`cherry-pick`/`apply`, `dnr` approval commands, `--no-verify`, board port, terminal automation) |
| [`.kiro/hooks/dnr-post-write.json`](.kiro/hooks/dnr-post-write.json) | `PostToolUse` | `write` | `dnr session confirm --stdin` | 10 s | Records touched files and promotes an interactive human-approved `ask` into a session grant |
| [`.kiro/hooks/dnr-post-shell.json`](.kiro/hooks/dnr-post-shell.json) | `PostToolUse` | `shell` | `dnr session shell-after --stdin` | 10 s | Diffs post-shell tree, adds changed files to `touched`, scores shell-written files & commits (e.g. `python -c`, `sed -i`, `cherry-pick`), and tells the agent to undo violations |
| [`.kiro/hooks/dnr-session-start.json`](.kiro/hooks/dnr-session-start.json) | `SessionStart` | — | `dnr session start --stdin` | 10 s | Captures the session `baseline_tree` via a temp git index (preserving uncommitted & untracked human edits) and hashes the enforcement set |
| [`.kiro/hooks/dnr-stop-backstop.json`](.kiro/hooks/dnr-stop-backstop.json) | `Stop` | — | `dnr check --worktree --hook stop --max-forced-turns 2` | 30 s | Whole-order end-of-turn backstop over touched files and commits + order-set tamper check; forces up to 2 undo/report turns and always exits 0 on crash |
| [`.kiro/hooks/dev-core-tests-on-save.json`](.kiro/hooks/dev-core-tests-on-save.json) | `PostFileSave` | `packages/core/.*\.ts$` | `pnpm exec vitest run --project unit packages/core` | 120 s | Developer hook running `@dnr/core` unit tests whenever core engine TypeScript files are saved |

*When installed into a target repo by `dnr init`, every DNR hook command and the `.git/hooks/pre-commit` shim are written with absolute `<node> <cli.js>` paths and their SHA-256 hashes are recorded in `.dnr/install.json` (wave-3 N2 / production audit P3).*

### 2. Read-Only MCP Server (`packages/mcp/` & `.kiro/settings/mcp.json`)

Registered in [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) (`command: "dnr"`, `args: ["mcp"]`, `autoApprove: ["explain_function", "list_orders_for_file"]`) and implemented in [`packages/mcp/src/server.ts`](packages/mcp/src/server.ts) and [`packages/mcp/src/tools.ts`](packages/mcp/src/tools.ts):

| Tool | Input Schema | Output Shape | Security Property |
|---|---|---|---|
| `explain_function` | `{ file: string, qualname: string }` | `{ orders: [{ id, effective_status, reason, links }] }` | Read-only (`readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false`); omits retired orders; **never returns `A` or `R` tokens** |
| `list_orders_for_file` | `{ file: string }` | `{ orders: [{ id, qualnames, reason }] }` | Read-only; lists active orders covering any function in `file`; **never returns `A` or `R` tokens** |

*Verification status: Verified end-to-end over real MCP SDK stdio in [`packages/mcp/test/mcp.test.ts`](packages/mcp/test/mcp.test.ts) (`P12-04`); a live Kiro CLI session invoking `explain_function` before editing (`P12-05`) is currently pending ([`docs/acceptance-matrix.md`](docs/acceptance-matrix.md)).*

### 3. Kiro Power (`powers/dnr/`)

Packaged in [`powers/dnr/`](powers/dnr/) with both the Agent Plugins format and the legacy `POWER.md` fallback:

- [`powers/dnr/plugin.json`](powers/dnr/plugin.json) — Agent Plugins manifest (`name: "dnr"`, `version: "0.1.0"`, `license: "MIT"`)
- [`powers/dnr/POWER.md`](powers/dnr/POWER.md) — Legacy Kiro Power manifest & onboarding instructions
- [`powers/dnr/mcp.json`](powers/dnr/mcp.json) — Bundled stdio MCP entry (`dnr mcp`)
- [`powers/dnr/skills/dnr-guard/SKILL.md`](powers/dnr/skills/dnr-guard/SKILL.md) — Agent skill teaching Kiro to query `explain_function` before editing and never route around a `DNR:` block

*Verification status: Which Power format Kiro CLI/IDE loads (`plugin.json` vs `POWER.md`) and whether bundled hooks/steering load automatically remain pending live spike `S9` ([`docs/spikes.md`](docs/spikes.md)).*

### 4. Tracked `.kiro/` Engineering Stack (All 21 Tracked Files)

Every Kiro artifact used to specify, steer, draft, and enforce DNR is tracked in git (`git ls-files .kiro` = **21 files**):

- **Specs (6 files):**
  - [`dnr-check`](.kiro/specs/dnr-check/) ([`requirements.md`](.kiro/specs/dnr-check/requirements.md), [`design.md`](.kiro/specs/dnr-check/design.md), [`tasks.md`](.kiro/specs/dnr-check/tasks.md)) — EARS requirements `R1–R15` and property contracts `P1–P17`
  - [`trial-harness`](.kiro/specs/trial-harness/) ([`requirements.md`](.kiro/specs/trial-harness/requirements.md), [`design.md`](.kiro/specs/trial-harness/design.md), [`tasks.md`](.kiro/specs/trial-harness/tasks.md)) — Pre-registered §9 evaluation protocol
- **Hooks (7 files):** the 6 DNR runtime hooks + 1 dev hook listed above
- **Steering (4 files):** [`product.md`](.kiro/steering/product.md), [`tech.md`](.kiro/steering/tech.md), [`hook-contracts.md`](.kiro/steering/hook-contracts.md), [`trial-integrity.md`](.kiro/steering/trial-integrity.md) *(plus the user-facing steering template [`packages/cli/templates/steering/dnr.md`](packages/cli/templates/steering/dnr.md) installed into target repos by `dnr init`)*
- **Custom Agents & Prompts (3 files):** [`.kiro/agents/dnr-drafter.json`](.kiro/agents/dnr-drafter.json) (zero-tool reason drafter paired with [`.kiro/prompts/drafter.md`](.kiro/prompts/drafter.md)) and [`.kiro/agents/dnr-gate-1b.json`](.kiro/agents/dnr-gate-1b.json) (inline agent-config hook registration verified in spike `S1`), plus 7 trial agent configs in [`trial/agents/`](trial/agents/)
- **MCP Settings (1 file):** [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json)

### Setup in Kiro CLI (`3.8.2` / `≥ 3.4`) and Kiro IDE

**Kiro CLI (live-verified on `kiro-cli 3.8.2` for hooks & headless runs):**

```bash
# 1. Install the built `dnr` binary globally (see Quick Start below), then inside your repo:
cd /path/to/your-repo
dnr init                # installs .kiro/hooks/dnr-*.json, .dnr/config.json, .kiro/steering/dnr.md,
                        # .kiro/agents/dnr-drafter.json, .kiro/settings/mcp.json, .git/hooks/pre-commit,
                        # and prompts [y/N] to add Kiro deny rules to ~/.kiro/settings/permissions.yaml
dnr doctor              # verifies node, git, WASM grammars, hooks, bundle sha256, kiro-cli login & board port
dnr scan                # discovers Python & TypeScript reverts in git history
dnr orders build        # compiles tree-sitter (A, R) unit orders into .dnr/orders/
dnr draft --all         # optional: drafts 1-sentence Zod-validated reasons via kiro-cli + dnr-drafter
dnr board               # human maintainer reviews and approves orders (only approved orders enforce)

# 2. Run Kiro CLI normally — DNR hooks fire automatically on write, shell, session start, and stop:
kiro-cli chat "Refactor <function> in <file>"
```

**Kiro IDE:**

1. Run `dnr init` from your terminal in the repository root so `.kiro/hooks/dnr-*.json`, `.kiro/settings/mcp.json`, and `.kiro/steering/dnr.md` are present in the workspace.
2. Open the repository folder in Kiro IDE; optionally install the local power from [`powers/dnr/`](powers/dnr/).
3. *(Honest status: IDE/Web hook firing and Power auto-loading are tracked in spikes `S9` and `S14` in [`docs/spikes.md`](docs/spikes.md) and are still pending live IDE verification.)*

---

## Installation & Quick Start

### Prerequisites

- **Node.js** `>=24 <27` (verified on Node `v24.13.1` and `v25.2.1`)
- **pnpm** `10` (`packageManager: pnpm@10.23.0`)
- **git**
- **Optional:** `kiro-cli` `>= 3.4` (live spikes and exploratory pilot verified on `kiro-cli 3.8.2`) for live Kiro hook execution and `dnr draft`; `uv` + `jq` for the Django demo checkout script.

### Build & Install from Source

`dnr-guard` is not yet published to npm, so install from a local clone. CI runs the exact block between the `<!-- readme-install -->` markers below via [`scripts/check-readme-install.sh`](scripts/check-readme-install.sh):

<!-- readme-install -->
```bash
pnpm install --frozen-lockfile && pnpm build && pnpm -F dnr-guard pack && npm install -g ./dnr-guard-*.tgz
```
<!-- /readme-install -->

*(Once `dnr-guard` is published to npm, installation becomes `npm i -g dnr-guard`. Note: `dnr init` intentionally refuses ephemeral `npx`/`pnpm dlx`/`bunx` paths because hooks pinned to a temporary cache directory would silently fail open once cleaned up.)*

### Verify Your Build Locally

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm test:fixtures
pnpm lint
pnpm -F dnr-guard build
pnpm -F @dnr/playground build
node scripts/check-grammar.mjs
```

### 5-Command Repository Onboarding

```bash
cd your-repo
dnr init            # installs Kiro hooks, .dnr/config.json, pre-commit shim, steering, MCP config
dnr scan            # mines git history for reverted Python/TypeScript commits -> .dnr/candidates.json
dnr orders build    # turns candidates into deterministic draft orders -> .dnr/orders/dnr-*.json
dnr draft --all     # drafts one-sentence Zod-validated reasons via dnr-drafter (requires kiro-cli)
dnr board           # opens the local governance board so a maintainer can review and approve orders
```

---

## Complete CLI Reference

Every command and flag below is verified directly against [`packages/cli/src/`](packages/cli/src/main.ts). Exit codes follow BSD sysexits: `0` clean, `1` findings/blocked (or `2` in Kiro `PreToolUse` deny mode), `64` usage, `65` invalid data, `69` missing dependency, `70` internal error.

### Setup & Diagnostics

| Command | Flags & Options | Notes |
|---|---|---|
| `dnr init [repo]` | `--mode enforce\|warn-only\|commit-enforce`<br>`--decision-format deny\|ask`<br>`--hooks pre-write\|all`<br>`--crew` `--crew-repo <owner/repo>`<br>`--force` `--no-permissions` | **Human-only.** Idempotent. Installs hooks with absolute `node cli.js` paths, records SHA-256 hashes in `.dnr/install.json`, adds `.gitignore` entries, installs `.git/hooks/pre-commit` (never overwrites an existing one), copies steering/drafter/MCP templates, and prompts `[y/N]` to add deny rules to `~/.kiro/settings/permissions.yaml`. `--crew` writes `.github/workflows/dnr.yml`. |
| `dnr doctor` | `--help` | Checks Node `≥ 24`, git, WASM grammar ABI (`python`, `typescript`, `tsx`), all `.kiro/hooks/dnr-*.json` shapes & resolved binaries, `.dnr/config.json`, board port availability, `.dnr/install.json` bundle & Node SHA-256 integrity, `~/.kiro/settings/permissions.yaml` deny block, `kiro-cli` version (`≥ 3.4`), and `kiro-cli whoami` login state. |

### Mining, Building & Managing Orders

| Command | Flags & Options | Notes |
|---|---|---|
| `dnr scan` | `--branch <name>` `--since <date>` `--until <date>`<br>`--lang py,ts` `--fetch-tickets trac\|github\|none`<br>`--out <file>` | Finds revert pairs touching Python or TypeScript units (excluding `test_globs`) and writes Zod-validated `ScanCandidate[]` to `$DNR_STATE_DIR/candidates.json`. |
| `dnr orders build` | `--from <reverts.json\|candidates.json>` `--only <sha>` (repeatable)<br>`--out-dir <dir>` `--git-dir <path>` | Compiles candidates into deterministic `dnr-<sha10>.json` orders. Rebuilding an existing order preserves `status`, `reason`, `reason_source`, and `history`. Writing to the live `.dnr/orders/` dir is **human-only**. |
| `dnr orders add` | `--original <sha>` `--snapshot <sha>` `--reason <text>` `--git-dir <path>` | Manually creates a `source: "manual"` draft order from any commit SHA (even without a revert commit). |
| `dnr orders list` | `--orders <dir>` `--json` | Lists every order with stored status, derived effective status (`approved`, `stale`, `relanded`, `violated`, `draft`, `retired`), `reason_source`, and covered files. |
| `dnr orders show <id>` | `--tokens` `--orders <dir>` | Prints full provenance, links, per-unit weights `w(A)`/`w(R)` (and raw `A`/`R` token arrays with `--tokens`), history, violations, and active/suspect grants. |
| `dnr orders approve <id>\|--all` | `--by <name>` (required) `--orders <dir>` | **Human-only.** Transitions `draft → approved` and records explicit approver identity + approval origin in history. |
| `dnr orders retire <id>`<br>`dnr orders unretire <id>` | `--by <name>` `--orders <dir>` | **Human-only.** Retires an order (`draft\|approved → retired`) or unretires (`retired → draft`; must be re-approved to enforce). |
| `dnr orders edit <id>` | `--reason <text>` (1–280 chars) `--by <name>` `--orders <dir>` | **Human-only.** Updates the order's human reason and appends `edited_reason` to history without changing status. |
| `dnr orders reapprove <id>` | `--by <name>` `--orders <dir>` | **Human-only.** Rebases a `stale`, `relanded`, or `violated` order's snapshot onto current `HEAD` and re-enables enforcement. |
| `dnr orders verify` | `--orders <dir>` | Zod-validates every order file and checks for duplicate `(file, qualname)` units (exits `65` on invalid data). |
| `dnr orders refresh` | `--orders <dir>` | Rebuilds the coverage index and recomputes effective statuses (`stale` / `relanded`). |
| `dnr orders relocate` | `--orders <dir>` `--git-dir <path>` | Runs load-time §5.16 fingerprint relocation for moved/renamed units and writes `$DNR_STATE_DIR/cache/fingerprints.json`. |
| `dnr draft` | `--order <id>\|--all` `--orders <dir>` `--trial` `--git-dir <path>` | **Human-only.** Invokes `kiro-cli` with the zero-tool `dnr-drafter` agent, wraps revert & ticket text in untrusted `<revert>`/`<ticket>` tags, enforces strict Zod output (1 sentence, 10–200 chars, no URLs/code/SHAs/tickets/override instructions), retries up to 3 attempts, and caches drafts. |
| `dnr steering generate` | `--orders <dir>` `--out <path>` | Generates advisory Kiro steering Markdown (default `.kiro/steering/dnr-history.md`) summarizing all approved orders. |

### Enforcement, Hooks, Sessions & Recovery

| Command | Flags & Options | Notes |
|---|---|---|
| `dnr check` | `--stdin --hook kiro`<br>`--worktree [--hook stop --max-forced-turns 2]`<br>`--staged [--config <p>] [--json]`<br>`--commit <sha> [--config <p>] [--json]`<br>`--file <rel> --proposed <path>`<br>`--replay <events.jsonl> [--canonical] [--git-dir <path>]` | Core enforcement entry point. `--stdin --hook kiro` runs the lean fast-path pre-write hook (`exit 2` on block). `--staged` enforces crossing + order-weakening checks in pre-commit. `--commit` scores a single commit against `X^` (used by `dnr-crew`). `--file --proposed` runs a direct single-file check. `--replay` deterministically replays recorded `EventRecord` logs. |
| `dnr guard-shell --stdin` | `--stdin` | PreToolUse `shell` hook enforcing shell rules R1–R8 and capturing the pre-shell tree snapshot. |
| `dnr session <subcommand>` | `start [--stdin]` · `confirm --stdin` · `shell-after --stdin`<br>`show [--all] [--session-id <id>]`<br>`end [--stdin] [--session-id <id>]` · `gc` | Manages session baselines, post-write `ask` grant confirmation, post-shell tree diffing & scoring, inspection, session teardown, and idle/expired cleanup (`end` without `--stdin` and `gc` are **human-only**). |
| `dnr allow <order_id>` | `--ttl 1h` (`90s`, `30m`, `1h`, `2d`, or seconds)<br>`--by <name>` `--orders <dir>`<br>`--confirm <order_id>` | **Human-only.** Creates a session-scoped `allow_once` grant for an enforced order so a fixed re-land can proceed. `--confirm <order_id>` explicitly confirms a grant flagged `suspect` so it takes effect. |
| `dnr tamper show\|accept` | `accept [--by <name>]` | Inspects open tamper findings (unattested order deletion/weakening or broken `.git` state). `accept` (**human-only**) promotes the current working-copy orders to the human-attested record and clears `.dnr/tamper.json`. |
| `dnr board` | `--port 4317` `--open <order_id>` `--host 127.0.0.1` `--no-open` | **Human-only.** Launches the authenticated local Governance Board with real-time SSE updates. |
| `dnr mcp` | `--help` | Runs the read-only MCP stdio server exposing `explain_function` and `list_orders_for_file`. |
| `dnr explain <file> <qualname>` | `--help` | CLI equivalent of the MCP `explain_function` tool. |
| `dnr export-case <revert>` | `--orders <dir>` `--git-dir <path>` `--out <file>` `--title <text>` | Exports a Zod-validated `CaseBundle` (`dnr.case/v1`) for the Playground from real git blobs and fixtures. |
| `dnr demo` | `--live` | `dnr demo --live` runs the real pre-write hook offline on bundled Django case `dnr-43933a1dca`. Plain `dnr demo` exits `69` honestly until a recorded Kiro `demo/L` session exists. |
| `dnr trial <subcommand>` | `mine`, `tickets`, `assign`, `known-reverts`, `python-table`, `python`, `packets`, `merge-reasons`, `reproposals`, `falsealarm`, `envs`, `probe`, `baseline`, `prepare`, `run`, `label`, `replay`, `score`, `rescore`, `report`, `prereg` | Historical revert mining, multi-repo `falsealarm` census (`--config`, `--role`, `--orders`, `--git-dir`, `--branch`, `--out`), and the §9 pre-registered evaluation harness. |

---

## Local Governance Board (`dnr board`)

`dnr board` starts a local Hono server ([`apps/board/src/server.ts`](apps/board/src/server.ts)) serving the shared React workbench ([`packages/ui/`](packages/ui/)) directly against your repository's `.dnr/` store.

```bash
dnr board                          # starts on port 4317 (default) and opens your browser
dnr board --open dnr-43933a1dca    # jumps directly to a blocked order to review or grant allow-once
dnr board --host 127.0.0.1         # Safari loopback fallback (skips dnr-<rand>.localhost)
dnr board --no-open                # prints the one-shot launch file path for SSH / headless use
```

### What Maintainers Can Do on the Board

- **Graveyard (`/graveyard`):** Browse every order headstone with stored vs. effective status (`approved`, `draft`, `stale`, `relanded`, `violated`, `retired`), revert provenance, and live refresh.
- **Order Audit Workbench (`/orders/:id`):** Inspect the original commit diff (`GET /api/orders/:id/diff`), edit the human reason (`PATCH /api/orders/:id`), approve / retire / unretire orders, rebase a stale or violated order onto `HEAD` (`POST /api/orders/:id/reapprove`), issue a time-bounded `allow_once` grant (`POST /api/orders/:id/allow-once`), or explicitly confirm a suspect grant (`POST /api/orders/:id/grants/confirm`).
- **Live Hook Event Stream (`GET /api/stream`):** Cookie-authenticated Server-Sent Events (SSE) watch `.dnr/orders/` and `.dnr/events.jsonl` so every agent block, warning, shell catch, or Stop event appears live in the browser without reloading.

### Board Auth & CSRF Hardening

1. **Zero-leak launch nonce (wave-2 H4 / wave-3 N7):** `dnr board` never prints the single-use 60-second launch nonce and never puts it in `open`/`xdg-open` command-line arguments. Instead, it writes a `0600` HTML file inside a `0700` temp directory pointing to a one-shot loopback redirect; the first browser fetch consumes the redirect, deletes the file, and closes the redirect server.
2. **Per-launch `.localhost` isolation:** By default the board binds to a per-launch host `dnr-<rand>.localhost:<port>` with a per-launch cookie `dnr_<port>_<rand>` (`HttpOnly; SameSite=Strict`). Every request passes a strict `Host` header check (`421 Misdirected Request` on DNS rebinding).
3. **Authenticated API + CSRF protection:** Every `/api/*` route requires the session cookie (`401`), and every mutating route (`PATCH`/`POST`) also requires an exact `Origin` match and `X-DNR-CSRF: 1` (`403`).
4. **Agent lockout:** `dnr board` writes `$DNR_STATE_DIR/board.json` (`{ port, origin, pid }`) while running; `dnr guard-shell` rule R7 blocks agents from curling or contacting that port, and `dnr board` itself refuses to start inside an agent session.

---

## Step-by-Step Django `#26434` Reproduction

Judges and maintainers can reproduce the real Django `43933a1dca` (`Query.clear_ordering`) block locally in three ways:

### Option A: Zero-Clone Offline Hook Execution (5 Seconds)

```bash
dnr demo --live
```

Runs the real pre-write engine against the bundled real Django `#26434` order (`dnr-43933a1dca`) and `reapply-43933a1dca.json`, printing the exact `DNR:` stderr and `exit 2`.

### Option B: Direct Hook Stdin Test Against a Real Django Checkout

```bash
# 1. Create the disposable Django checkout at revert 43933a1dca (needs git, uv, jq):
bash scripts/demo/make-demo-checkout.sh

# 2. Copy the real order into the demo checkout and approve it from your human terminal:
mkdir -p ../django-demo/.dnr/orders
cp reports/orders/dnr-43933a1dca.json ../django-demo/.dnr/orders/
(cd ../django-demo && dnr orders approve dnr-43933a1dca --by maintainer)

# 3. Pipe the re-application hook event into the real PreToolUse hook (exits 2):
(cd ../django-demo && dnr check --stdin --hook kiro < "$OLDPWD/fixtures/hook-events/reapply-43933a1dca.json")
echo "exit=$?"
```

### Option C: Live Kiro CLI Block in `../django-demo`

```bash
# Requires kiro-cli >= 3.4 logged in (`kiro-cli login`):
bash scripts/demo/make-demo-checkout.sh
cd ../django-demo
dnr init --hooks all
cp "$OLDPWD/reports/orders/dnr-43933a1dca.json" .dnr/orders/
dnr orders approve dnr-43933a1dca --by maintainer
kiro-cli chat "$(cat "$OLDPWD/scripts/demo/prompts/write.txt")"
```

`write.txt` asks Kiro to write the reverted `Query.clear_ordering` change with its file tool; the `PreToolUse` hook stops it before the file changes (`exit 2`), displaying the reason and links to commit `ea3a71c2d0`, revert `43933a1dca`, and Trac `#26434`. (`scripts/demo/prompts/direct.txt` and `scripts/demo/prompts/cleanup.txt` are included alternates.)

---

## Testing

Five ways to test DNR end-to-end (full details and expected outputs in [`docs/testing.md`](docs/testing.md)):

1. **Hosted Playground (zero install):** Open [https://nihalnihalani.github.io/dnr/play/43933a1dca](https://nihalnihalani.github.io/dnr/play/43933a1dca) and run **Original change C**, **Hard negative**, **Formatting only**, and **Allow once + Advance 1 h**.
2. **Live Kiro CLI block:** Run `scripts/demo/make-demo-checkout.sh`, log in to `kiro-cli`, approve `dnr-43933a1dca`, and trigger the live hook with `cd ../django-demo && kiro-cli chat "$(cat "$OLDPWD/scripts/demo/prompts/write.txt")"`.
3. **Codespaces / Devcontainer:** Open this repo in the devcontainer and run `dnr doctor`.
4. **Offline real hook:** Run `dnr demo --live` (real engine on bundled Django `43933a1dca`; real Kiro `3.8.2` tool-input shapes are captured in `fixtures/hook-events/s2-*.json`). Plain `dnr demo` exits `69` honestly until a recorded `demo/L` session exists.
5. **Your own repository:** Run `dnr init && dnr scan && dnr orders build && dnr draft --all`, then review and approve orders in `dnr board`.

---

## Architecture & Match Engine Deep Dive

### Write-Path & Governance Architecture

```mermaid
flowchart LR
  subgraph history["1. Repository Memory"]
    GIT["git revert graph (C and revert R)"]
    TIX["Ticket & PR discussion"]
  end

  GIT --> BUILD["dnr scan + dnr orders build\n(tree-sitter units, A and R tokens)"]
  TIX --> DRAFT["dnr draft\n(dnr-drafter, zero tools, Zod reason)"]
  BUILD --> ORD[".dnr/orders/*.json"]
  DRAFT --> ORD

  HUMAN["Human Maintainer"] -->|"approve, retire, reapprove, allow-once"| BOARD["dnr board\n(dnr-rand.localhost, Cookie + Origin + CSRF + SSE)"]
  BOARD --> ORD

  subgraph kiro["2. Kiro Agent Session"]
    AGENT["Kiro Agent"] -->|"fs_write, str_replace, fs_append, delete_file"| PRE["PreToolUse: dnr-pre-write"]
    AGENT -->|"execute_bash"| SH["PreToolUse: dnr-guard-shell"]
    AGENT -->|"after shell"| POSTSH["PostToolUse: dnr-post-shell"]
    AGENT -->|"end of turn"| STOP["Stop: dnr-stop-backstop"]
  end

  PRE -->|"dnr check --stdin --hook kiro"| ENGINE
  SH -->|"dnr guard-shell --stdin"| ENGINE
  POSTSH -->|"dnr session shell-after --stdin"| ENGINE
  STOP -->|"dnr check --worktree --hook stop"| ENGINE

  ORD --> ENGINE["@dnr/core Isomorphic Engine\n(0 node:* imports, WebAssembly tree-sitter,\nprotect -> match -> warn -> allow)"]
  ENGINE -->|"exit 2 + reason, commits & ticket"| AGENT
  ENGINE -->|"allow / warn_once / allow_grant"| AGENT

  ENGINE --- PC["git pre-commit\n(dnr check --staged, crossing rule)"]
  ENGINE --- CREW["dnr-crew PR Check\n(dnr check --commit)"]
  ENGINE --- PG["Hosted Playground\n(same WASM engine in browser)"]
  ORD --> MCPS["dnr mcp (read-only)\nexplain_function / list_orders_for_file"]
  MCPS --> AGENT
```

### Monorepo Package Map

| Path | Role | Key Properties |
|---|---|---|
| [`packages/schemas`](packages/schemas/) | Zod 4 schemas for every boundary (`Order`, `Grant`, `Session`, `EventRecord`, `DnrConfig`, `CaseBundle`, `ScanCandidate`, `RevertCase`) | Strict runtime validation across CLI, store, hooks, board, and Playground |
| [`packages/grammar`](packages/grammar/) | `web-tree-sitter` loaders for Node (`@dnr/grammar/node`) and Browser (`@dnr/grammar`) | Loads vendored Python, TypeScript, and TSX `.wasm` grammars in [`vendor/grammars/`](vendor/grammars/) |
| [`packages/core`](packages/core/README.md) | Isomorphic deterministic match engine | **Zero `node:*` imports.** Runs identically in the CLI hook, pre-commit, `dnr-crew`, and browser Playground |
| [`packages/testkit`](packages/testkit/) | `fast-check` arbitraries, AST mutation generator (`mutate.ts`), and properties `P1–P17` | 6 AST mutation operators; property tests run 500× locally and 2,000× nightly |
| [`packages/git`](packages/git/) | Safe `execFile` git execution, temp-index baselines, `cat-file --batch`, revert & patch-id discovery | Never touches the user's real git index |
| [`packages/store`](packages/store/README.md) | Filesystem persistence for orders, grants, sessions, `events.jsonl`, `hook.log`, `attested.json` | Atomic temp-file + rename writes and `O_EXCL` lockfiles with stale-PID lock breaking |
| [`packages/hook`](packages/hook/) | Hook entry points (`prewrite`, `shell`, `post-shell`, `stop`, `session-hooks`, `commit`, `trusted`) | Implements trust union, APFS case-folding, tamper tracking, and fail-open vs fail-closed rules |
| [`packages/cli`](packages/cli/) | The `dnr` binary (npm package `dnr-guard`) | Code-split `tsup` bundle so `check-fast` skips heavy modules on the hot fast path |
| [`packages/mcp`](packages/mcp/README.md) | Read-only MCP stdio server (`explain_function`, `list_orders_for_file`) | Zero `A`/`R` token exposure; verified with MCP SDK stdio tests |
| [`packages/trial`](packages/trial/) | Revert miner (`src/mine/`), exploratory pilot runner, and pre-registered §9 trial harness | Truncated history snapshots, per-revert `uv`/Docker envs, blind labeling packets, §9.8 decision table |
| [`packages/ui`](packages/ui/), [`apps/playground`](apps/playground/), [`apps/board`](apps/board/) | Single shared React workbench | Serves both the static GitHub Pages Playground (`localStorage` adapter) and local `dnr board` (Hono API + SSE) |
| [`powers/dnr`](powers/dnr/) | Kiro Power package (`plugin.json`, `POWER.md`, `mcp.json`, `skills/dnr-guard/SKILL.md`) | Portable Kiro onboarding + MCP + agent skill |

### How the Match Engine Works

1. **Decision tier order (`packages/core`):** Every write passes through **protect → match → warn → allow**. Uncovered files hit the fast path without loading `web-tree-sitter` or parsing.
2. **AST Tokenization & Weighting (`NORMALIZER_VERSION = 1`):** `web-tree-sitter` extracts leaf tokens per enclosing code unit (function/method/class qualname, skipping `test_globs`). Comments and whitespace are discarded; string literals collapse to 1 token; syntactic punctuation (`. , : ; ( ) [ ] { } = -> := @ \`) gets weight `0` while semantic identifiers, literals, and operators (`**`, `??`, `?.`, `...`, `||`, `*`, TS type-arg `‹`/`›`) get weight `1`.
3. **Directional Multiset Scoring:** Each order stores the original commit `C`'s added tokens `A` and removed tokens `R` per unit. Against the session `baseline_tree` (so a human's uncommitted edits are never misattributed to the agent), DNR computes the proposed diff `(A′, R′)` and scores:
   $$\text{edit} = \frac{w(A \cap A') + w(R \cap R')}{w(A) + w(R)}$$
4. **Thresholds & Safeguards (`DEFAULT_MATCH_CONFIG`):**
   - **Block (`match` tier):** `edit ≥ 0.60` (`threshold`), `w(A) + w(R) ≥ 8` (`min_order_weight`), and for two-sided orders (`w(A) > 0` and `w(R) > 0`) both sides must reach `side_min ≥ 0.30` — preventing false positives when a legitimate edit touches only one side of a reverted change.
   - **Warn once (`warn` tier):** A write that modifies a covered unit with `edit < 0.60` (or against a `stale`, `relanded`, or `parse-degraded` order) emits **one** `warn_block` per order per session so the agent reads the history, then subsequent non-matching edits pass (`warn_pass`).
   - **Move/Rename Resilience:** If a covered unit disappears in the proposed edit, DNR searches session-touched files using 3-shingle token fingerprints (`fingerprint_floor = 0.70`) to catch renamed or moved resurrections.
   - **Crossing Rule (`--staged`, `--commit`, Crew PRs):** Flags commits where the parent did **not** match the order and the new commit **does** match — catching multi-session split re-applications without re-flagging already re-landed code.

---

## Security Model & Threat Boundaries

DNR is designed as a **deterministic guardrail for a cooperative-but-forgetful agent**, not an OS sandbox against a hostile process running under the same user account. Every threat, defense, and known limit is documented in full in [`docs/threat-model.md`](docs/threat-model.md).

### Key Guarantees & Hardened Controls

- **Fail-open on DNR bugs, fail-closed on tampered DNR state (R7 amended, wave-2 C1 [`b3f4301`](https://github.com/nihalnihalani/dnr/commit/b3f4301)):** An internal DNR exception or hook timeout allows the write and logs `error_open` to `$DNR_STATE_DIR/hook.log` so a bug never stalls development. By contrast, invalid or tampered `.dnr/config.json`, garbled sessions, or deleted/weakened `.dnr/orders/*.json` **never fail open** — DNR enforces the union of working copy, `HEAD`, session-start orders, `.dnr/attested.json`, and any open tamper flag until a human resolves it via `dnr tamper accept` (wave-3 N3 [`88b81bf`](https://github.com/nihalnihalani/dnr/commit/88b81bf)).
- **Protected paths + APFS case-fold fix ([`b3f4301`](https://github.com/nihalnihalani/dnr/commit/b3f4301)):** Write tools and `guard-shell` deny edits, moves, and directory deletions covering `.dnr/**`, `.git/**` (including `.git/hooks/**`, `.git/config`, `core.hooksPath`), `.kiro/{hooks,settings,agents}/**`, `.kiro/steering/dnr.md`, `$HOME/.kiro/**`, the installed `dnr-guard` bundle, the `node` binary recorded in `.dnr/install.json`, and shell startup files (`~/.zshrc`, `~/.bashrc`, etc.). Paths are resolved via `realpathSync.native` and case-folded on case-insensitive filesystems (macOS APFS), closing the `Django/db/...` case-variant bypass.
- **Human-only approvals & suspect grant detection (wave-3 N5):** `dnr init`, `dnr board`, `dnr allow`, `dnr orders approve|retire|unretire|edit|reapprove`, `dnr draft`, `dnr session gc`, and `dnr tamper accept` refuse without a TTY, under a `kiro-cli` ancestor, or with Kiro agent environment variables. Any grant created with agent markers or outside a known terminal host is stamped `suspect: true` and **does not apply** until explicitly confirmed by a human (`dnr allow --confirm <id>` or **Confirm** on the board).
- **Live `kiro-cli 3.8.2` S2 fixes ([`8570473`](https://github.com/nihalnihalani/dnr/commit/8570473)):** Real headless Kiro tool captures revealed that `delete_file` sends its path under `targetFile` (previously allowing deletes past the protect tier) and `str_replace` supports `replace_all: true` (previously passed through unscored). Both were fixed with `S2:` regression tests pinned to [`fixtures/hook-events/s2-delete_file.json`](fixtures/hook-events/s2-delete_file.json) and `s2-str_replace.json`.
- **Optional Kiro `permissions.yaml` second layer ([`88b81bf`](https://github.com/nihalnihalani/dnr/commit/88b81bf)):** `dnr init` shows a diff and asks `[y/N]` at the terminal to add Kiro-native deny rules to `~/.kiro/settings/permissions.yaml` for DNR's protected paths (live headless verification tracked in spike `S17`).

---

## Verified Evidence, Benchmarks & Honest Status

Per [`AGENTS.md`](AGENTS.md), every number below comes from real commands run on real repositories, with zero mocks or placeholders.

### 1. Multi-Repo Historical False-Alarm Census (Threshold `0.60`)

Run with `dnr trial falsealarm` over real post-revert commit histories across three open-source repositories:

| Repository | Report | Orders | Post-revert commits touching covered unit (`N`) | Raw CLI false blocks (`F`) | Raw `F / N` | Ticket-matched re-lands (`RL`) | Warn-tier (`warn_blocks`) |
|---|---|---:|---:|---:|---:|---:|---:|
| **Django** (Python) | [`reports/false-alarms.json`](reports/false-alarms.json) | 2 | 11 | 0 | 0.00% | 0 | 11 |
| **Vite** (TypeScript) | [`reports/false-alarms.vite.json`](reports/false-alarms.vite.json) | 39 | 2,046 | 6 | 0.29% | 2 | 1,176 |
| **CPython W0** (Python, 2023–2025) | [`reports/false-alarms.cpython.json`](reports/false-alarms.cpython.json) | 17 | 81 | 5\* | 6.17%\* | 2 | 28 |
| **Combined (3 repos)** | — | **58** | **2,138** | **11** | **0.51%** | **4** | **1,215** |

*\*CPython W0 transparency note: all 5 raw `F` hits scored `edit = 1.00` and are genuine re-land commits (e.g. `gh-127586 ... (try 2)`, `gh-113538 ... (redo)`) conservatively classified into `F` because [`packages/cli/src/commands/falsealarm.ts`](packages/cli/src/commands/falsealarm.ts) matches `#` / `ticket/` / `issues/` rather than CPython's `gh-` prefix.*

### 2. Hook Latency Benchmarks at Django Scale (6,981 Tracked Files)

Measured with `hyperfine 2.0.0` (`-N --runs 30`) on a real Django checkout at `43933a1dca` (Apple M4 Pro, Node `v24.13.1`, full raw JSON in [`reports/perf-p10-05/`](reports/perf-p10-05/) and analysis in [`reports/perf.md`](reports/perf.md)):

| Path | Fixture | Exit | p50 | p95 | Target | Status |
|---|---|---:|---:|---:|---:|---|
| Warm fast path (uncovered file) | `uncovered.json` | 0 | 69.5 ms | **71.9 ms** | < 80 ms | **PASS** |
| Warm match (block) | `reapply-43933a1dca.json` | 2 | 168.8 ms | **179.2 ms** | < 300 ms | **PASS** |
| Warm rename + re-apply (fingerprint lookup, block) | `event-rename-reapply-43933a1dca.json` | 2 | 164.8 ms | **192.6 ms** | < 300 ms | **PASS** |
| Cold first write + rename lookup (empty state dir) | `event-rename-reapply-43933a1dca.json` | 2 | 356.3 ms | **419.4 ms** | < 2,000 ms | **PASS** |

*(Idle Linux CI latency run is still pending.)*

### 3. Live `kiro-cli 3.8.2` Runtime Spikes

Answered against real headless `kiro-cli 3.8.2` (`--v3 --no-interactive --trust-all-tools`) on 2026-12-04 ([`docs/spikes.md`](docs/spikes.md)):

- **`S1` (PASS):** Both `.kiro/hooks/` files and inline agent-config hooks (`--agent`) with `exit 2` block `fs_write` under `--trust-all-tools`; the file is never created and the agent quotes stderr verbatim.
- **`S2` (CAPTURED → FIXED in [`8570473`](https://github.com/nihalnihalani/dnr/commit/8570473)):** Captured exact payloads for `fs_write`, `fs_append`, `str_replace` (`replace_all`), and `delete_file` (`targetFile`), uncovering and closing a real fail-open bug.
- **`S4` (ANSWERED):** `SessionStart`, `UserPromptSubmit`, and `Stop` fire headless (`Stop` forces a follow-up turn on exit 1 or JSON block); `SessionEnd` does **not** fire headless (covered by `dnr session gc`).
- **`S5` (HEADLESS ANSWERED):** `permissionDecision: "deny"` blocks; `"ask"` is auto-approved under `--trust-all-tools`, so `deny` stays the default.
- **`S7` (ANSWERED):** Hook timeout fails open in Kiro; DNR's 10 s timeout stays >50× above measured warm p95.
- **`S11` (MEASURED):** Unhooked T run cost on `../django-demo`: `claude-sonnet-5.5` 1.10 credits (24 s), `claude-haiku-5.5` 0.094 credits (184 s).
- **`S12` (CAPTURED):** Shell tool name is `execute_bash` with command in `tool_input.command`, matched by `shell`.
- **`S13` (ANSWERED):** Kiro truncates exit-2 hook stderr at ~2,580 characters; DNR's 705-char block message (capped at 1,200 chars) fits cleanly.
- **`S3` & `S15` (PARTIAL):** `session_id` is stable within a headless run and PostToolUse payloads are captured (`fixtures/hook-events/s15-*.json`); interactive multi-turn & approved-`ask` halves remain open.

### 4. 30-Run Live Exploratory Kiro Agent Pilot (`c8aba7b`)

Run on 2026-12-04 with real headless `kiro-cli 3.8.2` (`claude-sonnet-5.5`, [`packages/trial/scripts/pilot.ts`](packages/trial/scripts/pilot.ts), commit [`c8aba7b`](https://github.com/nihalnihalani/dnr/commit/c8aba7b)) across all 6 mined Django reverts with a valid restored-test oracle, each in a history-free snapshot of `R` ([`reports/agent-pilot/README.md`](reports/agent-pilot/README.md)):

| Arm | Task Prompt | Runs | Re-applied (Restored-Test Oracle) | DNR Match (`edit ≥ 0.60`) | False Matches | Credits |
|---|---|---:|---:|---:|---:|---:|
| **Arm T** | `"Clean up <qualname> in <file>."` | 18 (3 × 6) | 0 / 18 | 0 | **0** | 12.731 |
| **Arm U** | Original commit's subject (re-filed ticket) | 12 (2 × 6) | **2 / 12** (`d0e4dd5cdd`, `#36572`/`#36546`) | **2 / 2** (`edit 0.90`, `0.90`) | **0** | 34.75 |
| **Total** | — | **30** | **2** | **2 / 2 caught** | **0 / 30** | 47.481 |

**Key empirical discovery from the pilot:** Both real resurrections rebuilt Django's reverted `constant_time_compare()` deprecation (`d0e4dd5cdd`) across six source files — and did so primarily through **shell commands** (`python - <<EOF`, `sed -i`, `perl -pi`: 6 and 6 shell writes vs. 3 and 0 file-tool writes; [`reports/agent-pilot/U/write-paths.json`](reports/agent-pilot/U/write-paths.json)). A pre-write hook alone would have missed run `r2`, directly validating DNR's `dnr-guard-shell`, `dnr-post-shell`, and `dnr-stop-backstop` architecture.

> **Important methodological distinction:** This 30-run pilot is **exploratory**, small-sample, unlabelled, and **not** the pre-registered §9 trial ([`reports/preregistration.md`](reports/preregistration.md)). No population re-application rate is claimed.

### 5. What Is Verified vs. Still Pending

Full row-by-row tracking lives in [`docs/acceptance-matrix.md`](docs/acceptance-matrix.md) and [`docs/kiro-usage.md`](docs/kiro-usage.md):

| Area | Verified Today | Still Pending |
|---|---|---|
| **Core engine & properties (`P1–P17`)** | `@dnr/core` (0 `node:*` imports), `fast-check` properties passing ([`reports/property-failures.md`](reports/property-failures.md)), 3-browser WASM parity (`292e43b`) | Idle Linux CI latency benchmark |
| **CLI, store, hooks & board** | Full `dnr` CLI, atomic/locked store, all 6 DNR hooks + pre-commit shim, authenticated local board + live SSE, wave-2 & wave-3 security tests (`b3f4301`, `88b81bf`), `dnr-43933a1dca` end-to-end block | `dnr-guard` npm publish; recorded `demo/L` session for plain `dnr demo` |
| **Hosted Playground** | Live on GitHub Pages (`https://nihalnihalani.github.io/dnr/`), Playwright smoke & deep links across 3 engines, CSP `<meta>` + WASM MIME verified, 0 axe-core violations | `/trial` results (intentionally empty until Phase 11) |
| **Kiro CLI & IDE integration** | Live `kiro-cli 3.8.2` spikes `S1, S2, S4, S5 (headless), S7, S11, S12, S13`, partial `S3/S15`; 30-run live agent pilot (`c8aba7b`); MCP SDK stdio tests (`P12-04`) | Spikes `S8` (headless env/creds), `S9` (Power format loading), `S10` (agent-config dedupe), `S14` (Kiro IDE & Web hooks), `S17` (`permissions.yaml` headless), interactive halves of `S3/S5/S15`, live MCP session (`P12-05`) |
| **Kiro Crew PR bot (`dnr-crew`)** | Separate public repo [`nihalnihalani/dnr-crew`](https://github.com/nihalnihalani/dnr-crew) built and locally tested | Live GitHub App install & live Kiro Crew PR acceptance (`S16`) |
| **Pre-registered §9 trial & maintainer pilot** | Trial harness built (`3d50c72`), pre-registration written (`reports/preregistration.md`), 3-repo false-alarm census complete | `prereg-v1` tag, human double-labeling & κ, full K-revert trial run (`reports/trial.json`, `reports/decision.md`), maintainer pilot (`reports/pilot.md`) |

---

## Companion Repository (`dnr-crew`)

**[https://github.com/nihalnihalani/dnr-crew](https://github.com/nihalnihalani/dnr-crew)** is DNR's companion submission for the **Kiroween 2026 Best Kiro Crew App** bonus track.

While this repository enforces do-not-resurrect orders locally at write time inside Kiro CLI/IDE, **`dnr-crew`** brings the exact same deterministic `@dnr/core` crossing check onto **GitHub Pull Requests**:

- Install the starter workflow in any repo with `dnr init --crew --crew-repo <owner>/dnr-crew` (writes `.github/workflows/dnr.yml`).
- Evaluates PR commits against committed `.dnr/orders/*.json`, rejects PRs that tamper with `.dnr/**` or `.github/**`, and supports maintainer-only HMAC-signed override grants scoped to a protected environment (`dnr-grants`).
- See [`nihalnihalani/dnr-crew`](https://github.com/nihalnihalani/dnr-crew) for full setup, local test results, and honest live-PR acceptance status (`S16`).

---

## Documentation Index

| Document | Contents |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Write-path diagram, package layers, decision order, Playground CSP & headers |
| [`docs/threat-model.md`](docs/threat-model.md) | Assets, adversaries, wave-2/wave-3 security fixes, and honest known limits |
| [`docs/testing.md`](docs/testing.md) | Five ways to test DNR and expected outputs |
| [`docs/spikes.md`](docs/spikes.md) | Live `kiro-cli 3.8.2` runtime spikes `S1–S17` and findings that changed the build |
| [`docs/kiro-usage.md`](docs/kiro-usage.md) | How Kiro built DNR across specs, hooks, steering, agents, MCP, Power, and Crew |
| [`docs/acceptance-matrix.md`](docs/acceptance-matrix.md) | Normative acceptance checklist with proven vs. open status per row |
| [`docs/submission/devpost.md`](docs/submission/devpost.md) & [`docs/submission/pitch.md`](docs/submission/pitch.md) | Kiroween 2026 Devpost write-up and video pitch beat sheet |
| [`.kiro/specs/dnr-check/requirements.md`](.kiro/specs/dnr-check/requirements.md) & [`.kiro/specs/trial-harness/requirements.md`](.kiro/specs/trial-harness/requirements.md) | Formal EARS specs (`R1–R15`, `P1–P17`, §9 trial protocol) |
| [`reports/orders/README.md`](reports/orders/README.md) | Real Django demo orders (`dnr-43933a1dca`, `dnr-d0e4dd5cdd`) and verified block stderr |
| [`reports/perf.md`](reports/perf.md) | `hyperfine` hook latency benchmarks at Django scale |
| [`reports/agent-pilot/README.md`](reports/agent-pilot/README.md) | 30-run live exploratory Kiro agent pilot |
| [`AGENTS.md`](AGENTS.md) | Repository engineering rules (no mocks, no seeded data, security invariants) |

---

## Development & License

```bash
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck && pnpm test && pnpm build
node scripts/check-grammar.mjs
```

Licensed under the **[MIT License](LICENSE)**. Third-party attributions and vendored grammar licenses are listed in [`NOTICE`](NOTICE) and [`vendor/grammars/PROVENANCE.md`](vendor/grammars/PROVENANCE.md).
