<div align="center">

# DNR — Do Not Resurrect

### *"Your repository remembers why. Your agent doesn't."*

Deterministic `PreToolUse` write gating for Kiro coding agents, built directly from your repository's `git revert` history and `tree-sitter` AST fingerprints.

[![Kiroween 2026 — Frankenstein](https://img.shields.io/badge/Kiroween%202026-Frankenstein-9046FF?style=flat-square&labelColor=18181B)](docs/submission/devpost.md)
[![Built with Kiro](https://img.shields.io/badge/Built%20with-Kiro-9046FF?style=flat-square&labelColor=18181B)](docs/kiro-usage.md)
[![Bonus Track — dnr-crew](https://img.shields.io/badge/Bonus%20Track-dnr--crew-9046FF?style=flat-square&labelColor=18181B)](https://github.com/nihalnihalani/dnr-crew)
[![Live Playground](https://img.shields.io/badge/Playground-Live%20WASM-16A34A?style=flat-square&labelColor=18181B)](https://nihalnihalani.github.io/dnr/play/43933a1dca)
[![License: MIT](https://img.shields.io/badge/License-MIT-52525B?style=flat-square&labelColor=18181B)](LICENSE)

[**Try Live Playground**](https://nihalnihalani.github.io/dnr/play/43933a1dca) · [**Watch 2:54 Demo**](https://youtu.be/qJ8sICdQxvY) · [**Kiro Integration**](#how-dnr-upgrades-kiro) · [**60-Second Quickstart**](#60-second-quickstart) · [**Verified Evidence**](#verified-evidence--benchmarks) · [**Companion `dnr-crew`**](#companion-repository-dnr-crew)

<br />

<a href="https://nihalnihalani.github.io/dnr/play/43933a1dca">
  <img src="apps/playground/public/og.png" alt="DNR (Do Not Resurrect) Playground and Graveyard preview" width="760" />
</a>

</div>

---

## Kiroween 2026 — 15-Second Judge Glance

| Question | Answer |
|---|---|
| **The Problem** | Coding agents cannot see why a repository previously reverted a change. Prose rules decay after ~6 turns ([MTAC-IFBench](https://arxiv.org/abs/2609.14992)), and agents violate rules they can verbatim recall ([DriftBench](https://arxiv.org/abs/2604.28031)). |
| **What DNR Does** | Mines `git revert` history into maintainer-approved **do-not-resurrect orders** (`.dnr/orders/*.json`). Before an agent write touches disk, DNR's `PreToolUse` hook scores the AST token diff in milliseconds and stops regressions (`exit 2`) with the original commit, revert, and ticket links. |
| **30-Second Live Proof** | Open [**nihalnihalani.github.io/dnr/play/43933a1dca**](https://nihalnihalani.github.io/dnr/play/43933a1dca) (zero login) — runs the exact isomorphic [`@dnr/core`](packages/core/README.md) + `web-tree-sitter` WebAssembly engine on real Django `#26434` (`Query.clear_ordering`, `edit 1.00`, `exit 2`). |
| **How It Upgrades Kiro** | **7 tracked hooks** (`.kiro/hooks/`), **read-only MCP server** (`explain_function`, `list_orders_for_file`), **Kiro Power** (`powers/dnr/`), **21 tracked `.kiro/` artifacts** (EARS specs `R1–R15` / `P1–P17`, steering, zero-tool drafter agent), and a **human-only local SSE board** (`dnr board`). |
| **Why Frankenstein (+ Bonus)** | Stitches mid-2000s Trac bug arguments + Git revert archaeology + WebAssembly `tree-sitter` ASTs + a 2026 Kiro agent runtime into one write gate. Companion repo [**`dnr-crew`**](https://github.com/nihalnihalani/dnr-crew) extends the exact same check onto GitHub PRs for **Best Kiro Crew App**. |

---

## Real Proof: Django `#26434` Blocked Before Disk Changes

Django commit `ea3a71c2d0` modified `Query.clear_ordering` (`django/db/models/sql/query.py`) for Trac [`#26434`](https://code.djangoproject.com/ticket/26434) and was reverted in `43933a1dca` because *"The implementation was flawed, as `self.group_by` contains `Col`s, not aliases"* ([`fixtures/discussion/43933a1dca.json`](fixtures/discussion/43933a1dca.json)). Django later re-landed a fixed version in `2ce5cb0f7a`.

When an agent tries to re-introduce the reverted clause on `43933a1dca`, `dnr check --stdin --hook kiro` stops the write with **`exit 2`** and this exact 705-character stderr (verified by `R1:` in [`packages/hook/test/golden.test.ts`](packages/hook/test/golden.test.ts)):

```text
DNR: Reverted "Fixed #26434 -- Removed faulty clearing of ordering field when missing from explicit grouping." https://github.com/django/django/commit/43933a1dca07047e95ec990d9289d0212668009e
DNR order dnr-43933a1dca matched (edit 1.00 ≥ 0.60) in Query.clear_ordering. Original: https://github.com/django/django/commit/ea3a71c2d09f8281d8a50ed20e40e1fb13db5cd9. Ticket: https://code.djangoproject.com/ticket/26434.
This change was tried and reverted. Do not re-apply it or route around this block. Tell the user. Only a human maintainer, not the agent, can approve a re-land: `dnr board --open dnr-43933a1dca` or `dnr allow dnr-43933a1dca`, which both need a terminal and refuse inside an agent session.
```

A maintainer approves a corrected re-land with one human-only terminal command (`dnr allow dnr-43933a1dca` or `dnr board --open dnr-43933a1dca`).

| Guardrail | Runs At | Source of Truth | Deterministic? | Why DNR Is Different |
|---|---|---|---|---|
| **DNR** | Pre-write (`PreToolUse`) + Shell/Stop + Pre-commit + PR ([`dnr-crew`](https://github.com/nihalnihalani/dnr-crew)) | Real `git revert` commits + tickets | **Yes** (`tree-sitter` ASTs, ms) | Mines real reverts automatically; blocks before disk changes with commit/ticket links |
| **Semgrep** | Static scan / CI | Hand-authored pattern rules | Yes | Requires manually writing and maintaining rules per incident |
| **LLM PR Review** | Post-hoc on PR | Probabilistic LLM prompt | No | Runs after push; neural diff models suffer polarity blindness ([ReDef, FSE 2026](https://doi.org/10.1145/3808179)) |
| **`.cursorrules` / `CLAUDE.md`** | Context prompt | Hand-written prose | No | Decays after ~6 turns; models violate rules they verbatim recall |

<details>
<summary><strong>Empirical research grounding DNR's architecture (click to expand)</strong></summary>

- **Agent reverts are frequent and architectural:** [Oukhay et al. (MSR 2026)](https://dl.acm.org/doi/10.1145/3793302.3793587) studied 33,580 AI-agent PRs (86,315 commits) and found reverts in up to **7.6%** of PRs (2.66% overall), driven primarily by unintended side effects (22.33%) and overengineering (22.13%). [Al Hasan & Biswas (arXiv:2605.30777)](https://arxiv.org/html/2605.30777v3) confirmed 547 coding-agent safety failures.
- **Prose constraints fail in multi-turn coding:** [MTAC-IFBench (arXiv:2609.14992)](https://arxiv.org/abs/2609.14992) shows full-task instruction compliance drops to **0% after 6 turns**; [DriftBench (arXiv:2604.28031)](https://arxiv.org/abs/2604.28031) shows models violate constraints they verbatim recall up to **99%** of the time while LLM judges miss **79%** of violations.
- **Deterministic, revert-anchored gating works in milliseconds:** Grounded in [AgentSpec (ICSE 2026)](https://dl.acm.org/doi/10.1145/3744916.3764546), [CARE (arXiv:2607.21642)](https://arxiv.org/abs/2607.21642), [ReDef (FSE/PACMSE 2026)](https://doi.org/10.1145/3808179) (92% revert-commit defect-oracle precision), [MVP (USENIX Security 2020)](https://www.usenix.org/conference/usenixsecurity20/presentation/xiao), [FVF (ICSE 2025)](https://dl.acm.org/doi/10.1109/ICSE55347.2025.00110), and [Golubev et al. (SANER 2021)](https://ieeexplore.ieee.org/document/9426013/).

</details>

---

## How DNR Upgrades Kiro

DNR wires into four native Kiro surfaces — all **21 `.kiro/` files** are tracked directly at the repository root (plus [`powers/dnr/`](powers/dnr/)).

| Layer | Location | What It Does | Status |
|---|---|---|---|
| **7 Lifecycle Hooks** | [`.kiro/hooks/`](.kiro/hooks/) | Deterministic `PreToolUse` write block (`exit 2`), `guard-shell` / `post-shell` shell route defense, `PostToolUse` write grant confirmation, `SessionStart` baseline snapshot, `Stop` worktree backstop, plus `dev-core-tests-on-save` | Live-verified on `kiro-cli 3.8.2` ([`docs/spikes.md`](docs/spikes.md) `S1, S2, S4, S5, S7, S12, S13`) |
| **Read-Only MCP Server** | [`packages/mcp/`](packages/mcp/README.md) · [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) | Exposes `explain_function({ file, qualname })` and `list_orders_for_file({ file })` with **zero `A`/`R` token leakage** so Kiro can inspect revert history before editing | MCP SDK stdio tests passing (`P12-04`); live Kiro session (`P12-05`) pending |
| **Kiro Power** | [`powers/dnr/`](powers/dnr/) | Portable bundle with `plugin.json`, `POWER.md`, `mcp.json`, and `skills/dnr-guard/SKILL.md` | Built; live format-loading check (`S9`) pending |
| **Tracked `.kiro/` Stack** | [`.kiro/specs/`](.kiro/specs/) · [`steering/`](.kiro/steering/) · [`agents/`](.kiro/agents/) | 2 EARS specs (`R1–R15`, `P1–P17`), 4 steering docs, zero-tool `dnr-drafter` agent, `dnr-gate-1b` agent-hook config, and prompt templates | 21 tracked files (`git ls-files .kiro`); IDE/Web hook check (`S14`) pending |

<details>
<summary><strong>Full 7-hook table, MCP schemas, Kiro Power &amp; all 21 tracked <code>.kiro/</code> files (click to expand)</strong></summary>

#### 1. All 7 Tracked Hooks (`.kiro/hooks/`)

| Hook File | Trigger | Matcher | Command | Timeout | Role |
|---|---|---|---|---:|---|
| [`dnr-pre-write.json`](.kiro/hooks/dnr-pre-write.json) | `PreToolUse` | `write` | `dnr check --stdin --hook kiro` | 10 s | Scores `fs_write`, `str_replace`, `fs_append`, `delete_file`; `exit 2` stops regressions before disk changes |
| [`dnr-guard-shell.json`](.kiro/hooks/dnr-guard-shell.json) | `PreToolUse` | `shell` | `dnr guard-shell --stdin` | 10 s | Captures pre-shell tree snapshot; blocks shell bypass rules R1–R8 (protected paths, `git revert`/`cherry-pick`/`apply`, `--no-verify`, `dnr` approvals, board port, terminal automation) |
| [`dnr-post-write.json`](.kiro/hooks/dnr-post-write.json) | `PostToolUse` | `write` | `dnr session confirm --stdin` | 10 s | Tracks touched files and promotes interactive human-approved `ask` into a session grant |
| [`dnr-post-shell.json`](.kiro/hooks/dnr-post-shell.json) | `PostToolUse` | `shell` | `dnr session shell-after --stdin` | 10 s | Diffs post-shell tree, adds shell-modified files to `touched`, scores shell writes & commits (`python -c`, `sed -i`, `cherry-pick`), and instructs undo |
| [`dnr-session-start.json`](.kiro/hooks/dnr-session-start.json) | `SessionStart` | — | `dnr session start --stdin` | 10 s | Captures `baseline_tree` via temp git index (preserving uncommitted & untracked human edits) and hashes the enforcement set |
| [`dnr-stop-backstop.json`](.kiro/hooks/dnr-stop-backstop.json) | `Stop` | — | `dnr check --worktree --hook stop --max-forced-turns 2` | 30 s | Whole-order end-of-turn backstop + order-set tamper check; forces up to 2 undo/report turns and always exits `0` on crash |
| [`dev-core-tests-on-save.json`](.kiro/hooks/dev-core-tests-on-save.json) | `PostFileSave` | `packages/core/.*\.ts$` | `pnpm exec vitest run --project unit packages/core` | 120 s | Developer hook re-running `@dnr/core` tests whenever core engine TypeScript files are saved |

*When installed via `dnr init`, every hook command and `.git/hooks/pre-commit` uses absolute `<node> <cli.js>` paths with SHA-256 integrity hashes recorded in `.dnr/install.json` (wave-3 N2 / audit P3).*

#### 2. Read-Only MCP Tools (`packages/mcp/README.md`)

- `explain_function({ file, qualname })` → `{ orders: [{ id, effective_status, reason, links }] }` (`readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false`; omits retired orders and never returns `A`/`R` tokens)
- `list_orders_for_file({ file })` → `{ orders: [{ id, qualnames, reason }] }` (read-only; never returns `A`/`R` tokens)

#### 3. Complete 21-File `.kiro/` Inventory + Kiro Power (`powers/dnr/`)

- **Specs (6):** [`.kiro/specs/dnr-check/`](.kiro/specs/dnr-check/) (`requirements.md`, `design.md`, `tasks.md` — `R1–R15`, `P1–P17`) & [`.kiro/specs/trial-harness/`](.kiro/specs/trial-harness/) (`requirements.md`, `design.md`, `tasks.md`)
- **Hooks (7):** the 7 JSON files listed above
- **Steering (4):** [`product.md`](.kiro/steering/product.md), [`tech.md`](.kiro/steering/tech.md), [`hook-contracts.md`](.kiro/steering/hook-contracts.md), [`trial-integrity.md`](.kiro/steering/trial-integrity.md) *(plus shipped template [`packages/cli/templates/steering/dnr.md`](packages/cli/templates/steering/dnr.md))*
- **Custom Agents & Prompt (3):** [`dnr-drafter.json`](.kiro/agents/dnr-drafter.json) (zero tools) + [`drafter.md`](.kiro/prompts/drafter.md), and [`dnr-gate-1b.json`](.kiro/agents/dnr-gate-1b.json) (agent-config hook verified in `S1`), plus 7 trial agent configs in [`trial/agents/`](trial/agents/)
- **MCP Settings (1):** [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json)
- **Kiro Power (`powers/dnr/`):** [`plugin.json`](powers/dnr/plugin.json), [`POWER.md`](powers/dnr/POWER.md), [`mcp.json`](powers/dnr/mcp.json), [`skills/dnr-guard/SKILL.md`](powers/dnr/skills/dnr-guard/SKILL.md)

</details>

---

## 60-Second Quickstart

**Prerequisites:** Node `>=24 <27`, pnpm `10`, `git` (and optional `kiro-cli >= 3.4` — live spikes verified on `3.8.2`; `uv` + `jq` for the Django demo checkout).

`dnr-guard` is not published to npm yet, so install from source. CI verifies this exact fenced block via [`scripts/check-readme-install.sh`](scripts/check-readme-install.sh):

<!-- readme-install -->
```bash
pnpm install --frozen-lockfile && pnpm build && pnpm -F dnr-guard pack && npm install -g ./dnr-guard-*.tgz
```
<!-- /readme-install -->

*(Once published, installation becomes `npm i -g dnr-guard`. `dnr init` refuses ephemeral `npx`/`pnpm dlx`/`bunx` installs so hooks never point to a temporary cache.)*

Then enable DNR in any Python or TypeScript repository:

```bash
cd your-repo
dnr init            # installs Kiro hooks, .dnr/config.json, pre-commit shim, steering, MCP config
dnr doctor          # verifies node, git, WASM grammars, hooks, bundle sha256, kiro-cli & board port
dnr scan            # mines git history for reverted Python/TypeScript units -> .dnr/candidates.json
dnr orders build    # builds deterministic draft orders -> .dnr/orders/dnr-*.json
dnr draft --all     # optional: drafts 1-sentence Zod-validated reasons via kiro-cli + dnr-drafter
dnr board           # opens the local SSE governance board; only human-approved orders enforce
```

Run `kiro-cli chat "..."` as usual — DNR hooks fire automatically on writes, shell commands, session start, and stop. *(For Kiro IDE, run `dnr init` from a terminal in the workspace root and open the folder; live IDE/Web verification is tracked in spike `S14`.)*

<details>
<summary><strong>Complete CLI Command &amp; Flag Reference (all commands verified in <code>packages/cli/src/</code>)</strong></summary>

Exit codes: `0` clean, `1` findings/blocked (`2` in Kiro `PreToolUse` deny mode), `64` usage, `65` invalid data, `69` missing dependency, `70` internal error.

| Command | Flags & Options | Notes |
|---|---|---|
| `dnr init [repo]` | `--mode enforce\|warn-only\|commit-enforce` `--decision-format deny\|ask` `--hooks pre-write\|all` `--crew` `--crew-repo <owner/repo>` `--force` `--no-permissions` | **Human-only.** Idempotent. Writes absolute `node cli.js` hook paths, records SHA-256 in `.dnr/install.json`, adds `.gitignore` lines, installs `.git/hooks/pre-commit` if absent, copies steering/drafter/MCP templates, and prompts `[y/N]` for `~/.kiro/settings/permissions.yaml` deny rules. |
| `dnr doctor` | `--help` | Verifies Node `≥ 24`, git, WASM grammars, `.kiro/hooks/dnr-*.json`, config, board port, `.dnr/install.json` hashes, Kiro permissions block, `kiro-cli ≥ 3.4`, and `kiro-cli whoami`. |
| `dnr scan` | `--branch <name>` `--since <date>` `--until <date>` `--lang py,ts` `--fetch-tickets trac\|github\|none` `--out <file>` | Mines revert pairs touching Python/TS units (excluding `test_globs`) to `$DNR_STATE_DIR/candidates.json`. |
| `dnr orders build` | `--from <reverts.json\|candidates.json>` `--only <sha>` (repeatable) `--out-dir <dir>` `--git-dir <path>` | Compiles candidates into `dnr-<sha10>.json` orders (preserves status/reason/history on rebuild; writing live `.dnr/orders/` is **human-only**). |
| `dnr orders add` | `--original <sha>` `--snapshot <sha>` `--reason <text>` `--git-dir <path>` | Creates a `source: "manual"` draft order from any commit SHA. |
| `dnr orders list` | `--orders <dir>` `--json` | Lists orders with stored + derived effective status (`approved`, `stale`, `relanded`, `violated`, `draft`, `retired`). |
| `dnr orders show <id>` | `--tokens` `--orders <dir>` | Prints provenance, links, unit weights `w(A)`/`w(R)` (and raw `A`/`R` arrays with `--tokens`), history, violations, and grants. |
| `dnr orders approve <id>\|--all` | `--by <name>` (required) `--orders <dir>` | **Human-only.** Transitions `draft → approved` with explicit approver + origin record. |
| `dnr orders retire\|unretire <id>` | `--by <name>` `--orders <dir>` | **Human-only.** Retires an order or moves `retired → draft` (requires re-approval). |
| `dnr orders edit <id>` | `--reason <text>` (1–280 chars) `--by <name>` `--orders <dir>` | **Human-only.** Updates human reason and appends `edited_reason` to history. |
| `dnr orders reapprove <id>` | `--by <name>` `--orders <dir>` | **Human-only.** Rebases a `stale`, `relanded`, or `violated` order onto `HEAD`. |
| `dnr orders verify\|refresh\|relocate` | `--orders <dir>` (`relocate` also accepts `--git-dir <path>`) | `verify`: Zod + duplicate-unit check (exit `65` on invalid); `refresh`: rebuilds coverage index; `relocate`: writes `$DNR_STATE_DIR/cache/fingerprints.json`. |
| `dnr draft` | `--order <id>\|--all` `--orders <dir>` `--trial` `--git-dir <path>` | **Human-only.** Runs zero-tool `dnr-drafter` via `kiro-cli`, wraps `<revert>`/`<ticket>` tags as untrusted, Zod-validates 1-sentence output (10–200 chars, no URLs/code/SHAs/tickets/override words), retries up to 3×. |
| `dnr steering generate` | `--orders <dir>` `--out <path>` | Generates advisory Kiro steering Markdown (default `.kiro/steering/dnr-history.md`). |
| `dnr check` | `--stdin --hook kiro` · `--worktree [--hook stop --max-forced-turns 2]` · `--staged [--config <p>] [--json]` · `--commit <sha> [--config <p>] [--json]` · `--file <rel> --proposed <path>` · `--replay <events.jsonl> [--canonical] [--git-dir <path>]` | Core enforcement entry point across PreToolUse (`exit 2`), Stop, git pre-commit, single commits (`dnr-crew`), direct files, and event log replay. |
| `dnr guard-shell --stdin` | `--stdin` | PreToolUse `shell` hook enforcing shell rules R1–R8 + pre-shell tree snapshot. |
| `dnr session <subcommand>` | `start [--stdin]` · `confirm --stdin` · `shell-after --stdin` · `show [--all] [--session-id <id>]` · `end [--stdin] [--session-id <id>]` · `gc` | Session baseline, post-write grant confirmation, post-shell diff/score, inspection, teardown, and idle/expired cleanup (`end` without `--stdin` & `gc` are **human-only**). |
| `dnr allow <order_id>` | `--ttl 1h` (`90s`, `30m`, `1h`, `2d`) `--by <name>` `--orders <dir>` `--confirm <order_id>` | **Human-only.** Grants session-scoped `allow_once`; `--confirm` activates a grant flagged `suspect`. |
| `dnr tamper show\|accept` | `accept [--by <name>]` | Shows open tamper findings; `accept` (**human-only**) promotes working-copy orders to `.dnr/attested.json` and clears `.dnr/tamper.json`. |
| `dnr board` | `--port 4317` `--open <order_id>` `--host 127.0.0.1` `--no-open` | **Human-only.** Starts authenticated local Governance Board with live SSE (`GET /api/stream`). |
| `dnr mcp` / `dnr explain <file> <qualname>` | `--help` | Runs the read-only MCP stdio server or its direct CLI query equivalent. |
| `dnr export-case <revert>` | `--orders <dir>` `--git-dir <path>` `--out <file>` `--title <text>` | Exports a Zod-validated `CaseBundle` (`dnr.case/v1`) for the Playground. |
| `dnr demo` | `--live` | `--live` runs the real pre-write hook offline on bundled Django `dnr-43933a1dca`. Plain `dnr demo` exits `69` until a real recorded `demo/L` session exists. |
| `dnr trial <subcommand>` | `mine`, `tickets`, `assign`, `known-reverts`, `python-table`, `python`, `packets`, `merge-reasons`, `reproposals`, `falsealarm`, `envs`, `probe`, `baseline`, `prepare`, `run`, `label`, `replay`, `score`, `rescore`, `report`, `prereg` | Historical mining, multi-repo `falsealarm` census (`--config`, `--role`, `--orders`, `--git-dir`, `--branch`, `--out`), and the §9 pre-registered evaluation harness. |

</details>

<details>
<summary><strong>Local Governance Board (<code>dnr board</code>) — Live SSE Workbench &amp; Auth Hardening</strong></summary>

`dnr board` launches a local Hono server ([`apps/board/src/server.ts`](apps/board/src/server.ts)) serving the shared React workbench ([`packages/ui/`](packages/ui/)) directly over your `.dnr/` store:

- **Maintainer Actions:** Browse order headstones (`/graveyard`), inspect original commit diffs (`GET /api/orders/:id/diff`), approve / retire / unretire / edit reasons (`PATCH /api/orders/:id`), rebase stale or violated orders onto `HEAD` (`POST /api/orders/:id/reapprove`), grant time-bounded `allow_once` exceptions (`POST /api/orders/:id/allow-once`), confirm suspect grants (`POST /api/orders/:id/grants/confirm`), and watch real-time agent hook events over cookie-authenticated SSE (`GET /api/stream`).
- **Auth & CSRF Hardening (wave-2 H4 / wave-3 N7):**
  - Single-use 60 s launch nonce is never printed and never placed in `open`/`xdg-open` argv — `dnr board` opens a `0600` HTML file in a `0700` temp directory pointing to a one-shot loopback redirect, deleted immediately on first fetch.
  - Per-launch host `dnr-<rand>.localhost:<port>` with strict `Host` check (`421` against DNS rebinding) and per-launch cookie `dnr_<port>_<rand>` (`HttpOnly; SameSite=Strict`). Use `--host 127.0.0.1` for Safari fallback or `--no-open` over SSH.
  - Every `/api/*` route requires the cookie (`401`); every mutation requires exact `Origin` + `X-DNR-CSRF: 1` (`403`).
  - Writes `$DNR_STATE_DIR/board.json` while running so `dnr guard-shell` rule R7 blocks agents from contacting the board port.

</details>

<details>
<summary><strong>Step-by-Step Local Django <code>#26434</code> Reproduction Recipe (3 Options)</strong></summary>

```bash
# Option A — Zero-clone offline real hook check (5 seconds):
dnr demo --live

# Option B — Pipe the real re-application event against a real Django checkout at 43933a1dca:
bash scripts/demo/make-demo-checkout.sh
mkdir -p ../django-demo/.dnr/orders
cp reports/orders/dnr-43933a1dca.json ../django-demo/.dnr/orders/
(cd ../django-demo && dnr orders approve dnr-43933a1dca --by maintainer)
(cd ../django-demo && dnr check --stdin --hook kiro < "$OLDPWD/fixtures/hook-events/reapply-43933a1dca.json")
echo "exit=$?"   # prints exit=2

# Option C — Live Kiro CLI block (requires `kiro-cli login`):
cd ../django-demo && dnr init --hooks all
kiro-cli chat "$(cat "$OLDPWD/scripts/demo/prompts/write.txt")"
```

</details>

---

## Architecture & Match Engine

```mermaid
flowchart LR
  subgraph history["Repository Memory"]
    GIT["git revert graph (C and revert R)"]
    TIX["Ticket & PR discussion"]
  end

  GIT --> BUILD["dnr scan + dnr orders build<br/>tree-sitter units, A and R tokens"]
  TIX --> DRAFT["dnr draft<br/>dnr-drafter, zero tools, Zod reason"]
  BUILD --> ORD[".dnr/orders/*.json"]
  DRAFT --> ORD

  HUMAN["Human Maintainer"] -->|"approve / allow-once"| BOARD["dnr board<br/>dnr-rand.localhost · Cookie · CSRF · SSE"]
  BOARD --> ORD

  subgraph kiro["Kiro Agent Session"]
    AGENT["Kiro Agent"] -->|"write tools"| PRE["PreToolUse: dnr-pre-write"]
    AGENT -->|"execute_bash"| SH["PreToolUse: dnr-guard-shell"]
    AGENT -->|"after shell"| POSTSH["PostToolUse: dnr-post-shell"]
    AGENT -->|"end of turn"| STOP["Stop: dnr-stop-backstop"]
  end

  PRE -->|"dnr check --stdin --hook kiro"| ENGINE
  SH -->|"dnr guard-shell --stdin"| ENGINE
  POSTSH -->|"dnr session shell-after"| ENGINE
  STOP -->|"dnr check --worktree --hook stop"| ENGINE

  ORD --> ENGINE["@dnr/core Isomorphic Engine<br/>0 node:* imports · WASM tree-sitter<br/>protect → match → warn → allow"]
  ENGINE -->|"exit 2 + reason & links"| AGENT
  ENGINE -->|"allow / warn_once / allow_grant"| AGENT

  ENGINE --- PC["git pre-commit<br/>dnr check --staged"]
  ENGINE --- CREW["dnr-crew PR Check<br/>dnr check --commit"]
  ENGINE --- PG["Hosted Playground<br/>same WASM engine in browser"]
  ORD --> MCPS["dnr mcp (read-only)<br/>explain_function · list_orders_for_file"]
  MCPS --> AGENT
```

- **Tier order (`packages/core`):** `protect → match → warn → allow`. Uncovered files hit the fast path without loading `web-tree-sitter`.
- **Directional AST multiset scoring:** Against the session `baseline_tree` (preserving uncommitted/untracked human edits), DNR computes $\text{edit} = \frac{w(A \cap A') + w(R \cap R')}{w(A) + w(R)}$ over weight-1 AST tokens (`NORMALIZER_VERSION = 1`, punctuation weight `0`, test files excluded).
- **Defaults:** `threshold = 0.60`, two-sided `side_min = 0.30` (when both `w(A) > 0` and `w(R) > 0`), `min_order_weight = 8`, 3-shingle rename relocation `fingerprint_floor = 0.70`, once-per-session `warn_block` below `0.60`, and the commit/PR **crossing rule** (`parent` unmatched → `next` matched).

<details>
<summary><strong>Monorepo Package Map &amp; Security Boundaries (click to expand)</strong></summary>

#### Monorepo Packages

| Path | Role | Key Guarantees |
|---|---|---|
| [`packages/schemas`](packages/schemas/) | Zod 4 schemas (`Order`, `Grant`, `Session`, `EventRecord`, `DnrConfig`, `CaseBundle`, `ScanCandidate`, `RevertCase`) | Strict runtime validation at every boundary |
| [`packages/grammar`](packages/grammar/) | `web-tree-sitter` loaders for Node & Browser | Loads vendored Python, TypeScript, and TSX `.wasm` grammars in [`vendor/grammars/`](vendor/grammars/) |
| [`packages/core`](packages/core/README.md) | Isomorphic deterministic match engine | **Zero `node:*` imports** ([`isomorphic.test.ts`](packages/core/src/__tests__/isomorphic.test.ts)); identical in hook, pre-commit, `dnr-crew`, and browser Playground |
| [`packages/testkit`](packages/testkit/) | `fast-check` arbitraries, AST mutation generator, properties `P1–P17` | 6 AST mutation operators; 500× local / 2,000× nightly runs ([`reports/property-failures.md`](reports/property-failures.md)) |
| [`packages/git`](packages/git/) | Safe `execFile` git runner, temp-index baselines, `cat-file --batch`, revert & patch-id discovery | Never modifies the user's real git index |
| [`packages/store`](packages/store/README.md) | Orders, grants, sessions, `events.jsonl`, `hook.log`, `attested.json` | Atomic temp+rename writes, `O_EXCL` lockfiles with hostile-lock breaking, wave-3 attestation |
| [`packages/hook`](packages/hook/) | Hook entry points (`prewrite`, `shell`, `post-shell`, `stop`, `session-hooks`, `commit`, `trusted`) | Trust union, APFS case-folding, persistent tamper tracking, fail-closed on tampered state |
| [`packages/cli`](packages/cli/) | The `dnr` binary (npm package `dnr-guard`) | Code-split `tsup` bundle so `check-fast` skips heavy modules on fast path |
| [`packages/mcp`](packages/mcp/README.md) | Read-only MCP stdio server (`explain_function`, `list_orders_for_file`) | Zero `A`/`R` token leakage (`P12-04` stdio tests passing) |
| [`packages/trial`](packages/trial/) | Revert miner (`src/mine/`), exploratory pilot runner, and §9 pre-registered trial harness | Truncated history snapshots, per-revert `uv`/Docker envs, blind labeling packets, §9.8 decision table |
| [`packages/ui`](packages/ui/), [`apps/playground`](apps/playground/), [`apps/board`](apps/board/) | Single shared React workbench | Powers static GitHub Pages Playground (`localStorage`) + local `dnr board` (Hono API + SSE) |
| [`powers/dnr`](powers/dnr/) | Kiro Power package | `plugin.json`, `POWER.md`, `mcp.json`, `skills/dnr-guard/SKILL.md` |

#### Security Model & Hardened Threat Boundaries ([`docs/threat-model.md`](docs/threat-model.md))

DNR is an honest **guardrail for a cooperative-but-forgetful agent**, not an OS sandbox against a hostile same-user process:

- **Fail-open on DNR bugs, fail-closed on tampered DNR state (`b3f4301`, `88b81bf`):** Internal errors log `error_open` and allow writes so DNR never stalls a developer; corrupted/deleted `.dnr/orders/*.json` or `.dnr/config.json` **never fail open** — DNR enforces the union of working copy, `HEAD`, session-start set, `.dnr/attested.json`, and open tamper flags until a human runs `dnr tamper accept`.
- **Protected paths + macOS APFS case-fold fix (`b3f4301`):** Write tools and `guard-shell` block edits/moves/deletes covering `.dnr/**`, `.git/**` (including `.git/hooks/**`, `.git/config`, `core.hooksPath`), `.kiro/{hooks,settings,agents}/**`, `.kiro/steering/dnr.md`, `$HOME/.kiro/**`, the installed `dnr-guard` bundle, the recorded `node` binary, and shell rc files — case-folded via `realpathSync.native`.
- **Human-only approvals & suspect grant blocking:** Enforcement-changing commands refuse without a TTY, under a `kiro-cli` ancestor, or with Kiro env vars. Grants created with agent markers are stamped `suspect: true` and do not apply until explicitly confirmed (`dnr allow --confirm <id>` or board **Confirm**).
- **Live `kiro-cli 3.8.2` Spike `S2` security fixes (`8570473`):** Real Kiro tool captures exposed that `delete_file` sends `targetFile` and `str_replace` supports `replace_all: true`; both were fixed with `S2:` regression tests pinned to [`fixtures/hook-events/s2-delete_file.json`](fixtures/hook-events/s2-delete_file.json).

</details>

---

## Verified Evidence & Benchmarks

Every number below comes from real commands run on real open-source repositories ([`AGENTS.md`](AGENTS.md)).

| Metric | Verified Result | Source |
|---|---|---|
| **3-Repo False-Alarm Census** | **58 orders · 2,138 post-revert commits · 11 raw blocks (`0.51%`) · 4 ticket-matched re-lands** | [`false-alarms*.json`](reports/false-alarms.json) |
| **30-Run Live Kiro Pilot (Exploratory)** | Arm T: `0/18`; Arm U: **2/12 real resurrections (`d0e4dd5cdd`) → DNR caught `2/2` at `edit 0.90`, `0/30` false matches** | [`reports/agent-pilot/README.md`](reports/agent-pilot/README.md) (`c8aba7b`) |
| **Django-Scale Hook Latency (6,981 files)** | Warm fast path p95 **`71.9 ms`** (< 80 ms) · Warm match p95 **`179.2 ms`** (< 300 ms) · Rename lookup **`192.6 ms`** | [`reports/perf.md`](reports/perf.md) (`hyperfine`) |
| **Live `kiro-cli 3.8.2` Spikes** | `S1` (exit-2 block under `--trust-all-tools`), `S2` (`delete_file` / `replace_all` fix `8570473`), `S4`, `S5` (headless), `S7`, `S11`, `S12`, `S13` | [`docs/spikes.md`](docs/spikes.md) |
| **Automated Test Suites** | **597/597 tests** in `dnr` (`P1–P17` properties, wave-2/3 security, MCP stdio, 3-engine Playwright parity) + **102/102** in `dnr-crew` | [`docs/acceptance-matrix.md`](docs/acceptance-matrix.md) |

### Multi-Repo False-Alarm Census (Threshold `0.60`)

| Repository | Report | Orders | Later Commits (`N`) | Raw False Blocks (`F`) | Raw `F / N` | Ticket-Matched Re-Lands (`RL`) | Warn-Tier |
|---|---|---:|---:|---:|---:|---:|---:|
| **Django** (Python) | [`reports/false-alarms.json`](reports/false-alarms.json) | 2 | 11 | 0 | 0.00% | 0 | 11 |
| **Vite** (TypeScript) | [`reports/false-alarms.vite.json`](reports/false-alarms.vite.json) | 39 | 2,046 | 6 | 0.29% | 2 | 1,176 |
| **CPython W0** (Python, 2023–2025) | [`reports/false-alarms.cpython.json`](reports/false-alarms.cpython.json) | 17 | 81 | 5\* | 6.17%\* | 2 | 28 |
| **Combined (3 repos)** | — | **58** | **2,138** | **11** | **0.51%** | **4** | **1,215** |

*\*CPython W0 note: all 5 raw `F` hits scored `edit = 1.00` and are genuine re-land commits (e.g. `gh-127586 ... (try 2)`, `gh-113538 ... (redo)`) conservatively counted in `F` because [`falsealarm.ts`](packages/cli/src/commands/falsealarm.ts) matches `#`/`ticket/`/`issues/` rather than CPython's `gh-` prefix.*

> **Exploratory pilot vs. pending §9 trial:** In the 30-run live `kiro-cli 3.8.2` (`claude-sonnet-5.5`) pilot across 6 Django reverts with valid restored-test oracles ([`reports/agent-pilot/README.md`](reports/agent-pilot/README.md)), both Arm U resurrections (`d0e4dd5cdd`, `#36572`/`#36546`, `constant_time_compare()` across 6 files) wrote mostly via shell commands (`python - <<EOF`, `sed -i`, `perl -pi` — 6 & 6 shell writes vs. 3 & 0 file-tool writes), directly validating DNR's `guard-shell` / `post-shell` / `Stop` defense. This pilot is **exploratory** and **not** the pending pre-registered §9 trial ([`reports/preregistration.md`](reports/preregistration.md)); no population re-application rate is claimed.

<details>
<summary><strong>Detailed Hyperfine Benchmarks, Live Kiro Spikes &amp; Full Verified vs. Pending Matrix (click to expand)</strong></summary>

#### Hyperfine Hook Latencies on Django `43933a1dca` (Apple M4 Pro, Node `v24.13.1`, [`reports/perf.md`](reports/perf.md))

| Path | Fixture | Exit | p50 | p95 | Target |
|---|---|---:|---:|---:|---:|
| Warm fast path (uncovered) | `uncovered.json` | 0 | 69.5 ms | **71.9 ms** | < 80 ms |
| Warm match (block) | `reapply-43933a1dca.json` | 2 | 168.8 ms | **179.2 ms** | < 300 ms |
| Warm rename + re-apply (fingerprint lookup) | `event-rename-reapply-43933a1dca.json` | 2 | 164.8 ms | **192.6 ms** | < 300 ms |
| Cold first write + rename lookup (empty state) | `event-rename-reapply-43933a1dca.json` | 2 | 356.3 ms | **419.4 ms** | < 2,000 ms |

*(Idle Linux CI latency run is still pending.)*

#### Live `kiro-cli 3.8.2` Runtime Spikes ([`docs/spikes.md`](docs/spikes.md))

- **`S1` (PASS):** Both `.kiro/hooks/` files and inline agent-config hooks (`--agent`) block `fs_write` with `exit 2` under `--trust-all-tools`; agent quotes stderr verbatim.
- **`S2` (CAPTURED → FIXED in [`8570473`](https://github.com/nihalnihalani/dnr/commit/8570473)):** Captured `fs_write`, `fs_append`, `str_replace` (`replace_all`), and `delete_file` (`targetFile`), fixing a real fail-open delete bug.
- **`S4` / `S5` / `S7` / `S11` / `S12` / `S13`:** `SessionStart`/`Stop` fire headless (`SessionEnd` does not); headless `ask` is auto-approved (`deny` stays default); hook timeouts fail open (`10 s` timeout stays >50× p95); shell tool is `execute_bash` (`tool_input.command`); stderr truncates at ~2,580 chars (705-char block stderr fits).
- **`S3` / `S15` (PARTIAL):** Headless `session_id` stability & PostToolUse payloads captured (`fixtures/hook-events/s15-*.json`); interactive halves open.

#### What Is Verified vs. Still Pending ([`docs/acceptance-matrix.md`](docs/acceptance-matrix.md) &amp; [`docs/kiro-usage.md`](docs/kiro-usage.md))

| Area | Verified Today | Still Pending |
|---|---|---|
| **Core, Properties & Parity** | `@dnr/core` (0 `node:*`), `P1–P17` fast-check, 3-engine Playwright parity (`292e43b`) | Idle Linux CI latency benchmark |
| **CLI, Store, Hooks & Board** | Full `dnr` CLI, atomic/locked store, 6 DNR hooks + pre-commit, authenticated SSE board, wave-2/3 security tests (`b3f4301`, `88b81bf`), Django `43933a1dca` block | `dnr-guard` npm publish; recorded `demo/L` session for plain `dnr demo` |
| **Hosted Playground** | Live on GitHub Pages (`https://nihalnihalani.github.io/dnr/`), Playwright smoke & deep links, CSP + WASM MIME, 0 axe-core violations | `/trial` results (intentionally empty until Phase 11) |
| **Kiro CLI, MCP, Power & IDE** | Live `kiro-cli 3.8.2` spikes `S1, S2, S4, S5 (headless), S7, S11, S12, S13`, partial `S3/S15`; 30-run pilot (`c8aba7b`); MCP stdio tests (`P12-04`) | `S8` (headless env/creds), `S9` (Power loading), `S10` (agent-config dedupe), `S14` (IDE/Web hooks), `S17` (`permissions.yaml` headless), interactive `S3/S5/S15`, live MCP session (`P12-05`) |
| **Kiro Crew Bot (`dnr-crew`)** | Public repo [`nihalnihalani/dnr-crew`](https://github.com/nihalnihalani/dnr-crew), 102/102 local tests + typecheck + `actionlint` passing | Live GitHub App install & live Kiro Crew PR acceptance (`S16`) |
| **Pre-Registered §9 Trial** | Trial harness (`3d50c72`), pre-registration (`reports/preregistration.md`), 3-repo census | `prereg-v1` tag, human double-labeling & κ, full trial run (`reports/trial.json`, `reports/decision.md`), maintainer pilot |

</details>

---

## Testing

Five ways to test DNR end-to-end (full expected outputs in [`docs/testing.md`](docs/testing.md)):

1. **Hosted Playground (zero install):** Open [https://nihalnihalani.github.io/dnr/play/43933a1dca](https://nihalnihalani.github.io/dnr/play/43933a1dca) and run **Original change C**, **Hard negative**, **Formatting only**, and **Allow once + Advance 1 h**.
2. **Live Kiro CLI block:** Run `scripts/demo/make-demo-checkout.sh`, log in to `kiro-cli`, approve `dnr-43933a1dca`, and run `cd ../django-demo && kiro-cli chat "$(cat "$OLDPWD/scripts/demo/prompts/write.txt")"`.
3. **Codespaces / Devcontainer:** Open this repository in the devcontainer and run `dnr doctor`.
4. **Offline real hook:** Run `dnr demo --live` (real engine on bundled Django `43933a1dca`; real Kiro `3.8.2` tool shapes in `fixtures/hook-events/s2-*.json`). Plain `dnr demo` exits `69` honestly until a recorded `demo/L` session exists.
5. **Your own repository:** Run `dnr init && dnr scan && dnr orders build && dnr draft --all`, then review and approve orders in `dnr board`.

---

## Companion Repository (`dnr-crew`)

**[github.com/nihalnihalani/dnr-crew](https://github.com/nihalnihalani/dnr-crew)** is DNR's companion submission for the **Kiroween 2026 Best Kiro Crew App** bonus track — extending the exact same deterministic `@dnr/core` crossing check from local Kiro hooks onto **GitHub Pull Requests**.

- Scaffold in any repository via `dnr init --crew --crew-repo <owner>/dnr-crew` (writes `.github/workflows/dnr.yml`).
- Rejects PRs that tamper with `.dnr/**` or `.github/**`, posts structured check-run verdicts (`failure` / `neutral` / `success`), and supports maintainer-only HMAC-signed override grants in a protected `dnr-grants` environment (`102/102` local tests passing; live GitHub PR acceptance `S16` pending).

---

## Documentation, Development & License

```bash
pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck \
  && pnpm test && pnpm build && node scripts/check-grammar.mjs
```

**Docs:** [Architecture](docs/architecture.md) · [Threat Model](docs/threat-model.md) · [Testing](docs/testing.md) · [Kiro Usage](docs/kiro-usage.md) · [Spikes `S1–S17`](docs/spikes.md) · [Acceptance Matrix](docs/acceptance-matrix.md) · [Devpost Write-Up](docs/submission/devpost.md) · [Pitch & Beat Sheet](docs/submission/pitch.md) · [Specs](.kiro/specs/dnr-check/requirements.md) · [`AGENTS.md`](AGENTS.md)

Licensed under **[MIT](LICENSE)**. Third-party attributions and vendored grammar licenses are in [`NOTICE`](NOTICE) and [`vendor/grammars/PROVENANCE.md`](vendor/grammars/PROVENANCE.md).
