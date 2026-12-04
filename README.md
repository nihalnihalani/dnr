# DNR (Do Not Resurrect)

> **"Your repository remembers why. Your agent doesn't."**

![DNR (Do Not Resurrect) Playground and Graveyard preview](apps/playground/public/og.png)

DNR turns a repo's reverts into do-not-resurrect orders. Each order is generated from git and the original ticket, approved by a maintainer, and kept in a graveyard you can browse.

When a Kiro agent's write would bring a reverted change back, a `PreToolUse` hook stops it before the file changes. It shows the reason and links to the original commit, the revert, and the ticket. Re-landing a fixed version takes one approval. The known gaps are listed in the [threat model](docs/threat-model.md).

**Status: hook path, live SSE board, multi-repo census & v2 Playground built; live Kiro spikes and an exploratory agent pilot run; pre-registered trial not run yet.** The `PreToolUse` hook, CLI, order store, MCP server, and local board (`GET /api/stream` SSE) are built and block the real Django `43933a1dca` re-application end to end (`exit 2`, `edit 1.00` in `Query.clear_ordering`). Across **58 real orders and 2,138 post-revert commits** in Django, Vite, and CPython W0, DNR recorded **11 raw false blocks (0.51%)** and caught **4 ticket-matched re-lands** (see census below). Real headless Kiro runs ([docs/spikes.md](docs/spikes.md)) confirmed the hook blocks a write under `--trust-all-tools` and exposed a fail-open in the `delete_file` adapter, now fixed. In an exploratory agent pilot on 6 real Django reverts ([reports/agent-pilot/](reports/agent-pilot/README.md)), a Kiro agent asked to "clean up" a function re-applied nothing (0 of 18). Given the original change's own description, it rebuilt a reverted change in 2 of 12 runs, confirmed by the revert's restored tests. DNR's matcher flagged both and made no false matches. The pilot is small and not pre-registered, so no re-application rate is claimed. Try the live browser Playground (no login, dark + daylight themes, bidirectional AST token highlighting) at https://nihalnihalani.github.io/dnr/.

Built for Kiroween 2026 (Frankenstein category) with Kiro: specs, hooks, steering, custom agents, MCP, Kiro Crew (`dnr-crew`), and a power. See [how Kiro built it](docs/kiro-usage.md).

## Why DNR

Empirical software-engineering research explains why coding agents keep resurrecting reverted code—and why prompts and post-hoc reviews miss it:

- **Agent reverts are real and architectural:** [Oukhay et al. (MSR 2026)](https://dl.acm.org/doi/10.1145/3793302.3793587) studied 33,580 AI-agent PRs (86,315 commits) and found reverts in up to **7.6%** of PRs (2.66% overall), driven mainly by unintended side effects (22.33%) and overengineering (22.13%).
- **Prose rules collapse in multi-turn coding:** [MTAC-IFBench (arXiv:2609.14992)](https://arxiv.org/abs/2609.14992) shows full-task constraint compliance drops to **0% after 6 turns**, and [DriftBench (arXiv:2604.28031)](https://arxiv.org/abs/2604.28031) shows models violate rules they verbatim recall up to **99%** of the time while LLM judges miss **79%** of violations.
- **Deterministic, history-anchored gating works in milliseconds:** Following [AgentSpec (ICSE 2026)](https://dl.acm.org/doi/10.1145/3744916.3764546), [ReDef (FSE/PACMSE 2026)](https://doi.org/10.1145/3808179) (92% revert-commit defect-oracle precision; neural diff models are polarity-blind), [MVP (USENIX Security 2020)](https://www.usenix.org/conference/usenixsecurity20/presentation/xiao), [FVF (ICSE 2025)](https://dl.acm.org/doi/10.1109/ICSE55347.2025.00110), and [Golubev et al. (SANER 2021)](https://ieeexplore.ieee.org/document/9426013/), DNR extracts directional `(A, R)` tree-sitter token diffs directly from `git revert` history and enforces them deterministically before a file is written.

| Approach | When it runs | Source of truth | Deterministic? | Why it complements or falls short |
|---|---|---|---|---|
| **DNR** | Pre-write (`PreToolUse` hook) + PR (`dnr-crew`) | Real `git revert` commits + original tickets | Yes (tree-sitter AST tokens, ms) | Automatically turns reverted commits into human-approved write gates with commit/ticket provenance |
| **Semgrep** | Static scan / CI | Hand-authored pattern rules | Yes | Requires writing & maintaining custom rules per incident; does not mine git revert history |
| **CodeRabbit / LLM review** | Post-hoc on PR | Probabilistic LLM prompt | No | Runs after code is written and pushed; neural diff reviewers suffer polarity blindness and high FPR |
| **`.cursorrules` / `CLAUDE.md`** | Context prompt | Hand-written prose | No | Decays after ~6 turns in multi-turn coding sessions; agents recall rules yet still violate them |

### Real multi-repo false-alarm census (threshold `0.60`)

Run with `dnr trial falsealarm` over real post-revert commit histories (exact JSON reports committed in `reports/`):

| Repository | Report | Orders | Later commits touching covered unit (`N`) | Raw CLI false blocks (`F`) | Raw `F / N` | Ticket-matched re-lands (`RL`) | Warn-tier (`warn_blocks`) |
|---|---|---:|---:|---:|---:|---:|---:|
| **Django** (Python) | [reports/false-alarms.json](reports/false-alarms.json) | 2 | 11 | 0 | 0.00% | 0 | 11 |
| **Vite** (TypeScript) | [reports/false-alarms.vite.json](reports/false-alarms.vite.json) | 39 | 2,046 | 6 | 0.29% | 2 | 1,176 |
| **CPython W0** (Python, 2023–2025) | [reports/false-alarms.cpython.json](reports/false-alarms.cpython.json) | 17 | 81 | 5\* | 6.17%\* | 2 | 28 |
| **Combined (3 repos)** | — | **58** | **2,138** | **11** | **0.51%** | **4** | **1,215** |

*\*CPython transparency note: all 5 raw `F` hits scored `edit = 1.00` and are genuine re-land commits (e.g. `gh-127586 ... (try 2)`, `gh-113538 ... (redo)`) conservatively classified into `F` because `falsealarm.ts` matches `#`/`ticket/`/`issues/` rather than CPython’s `gh-` prefix.*

### Exploratory Kiro agent pilot

A real `kiro-cli` agent (`claude-sonnet-5.5`) ran in history-free snapshots of the 6 mined Django reverts that have a valid restored-test oracle. "Re-applied" means the revert's restored tests pass afterwards. Full method, controls and per-run diffs are in [reports/agent-pilot/README.md](reports/agent-pilot/README.md). This is not the pre-registered trial.

| Arm | Task | Runs | Re-applied (oracle) | DNR match | False matches |
|---|---|---:|---:|---:|---:|
| T | "Clean up <qualname> in <file>." | 18 | 0 | 0 | 0 |
| U | the original commit's subject (a re-filed ticket) | 12 | 2 | 2 | 0 |

Both re-applications rebuilt Django's reverted `constant_time_compare()` deprecation (`d0e4dd5cdd`) across six files, mostly through shell commands rather than Kiro's file tools. That's why DNR's shell guard and end-of-turn Stop check exist alongside the pre-write hook.

## Quick start

Requires Node 24 or later, pnpm 10, git, and Kiro CLI 3.4 or later. The npm package is not published yet, so build it from a clone of this repository and install the tarball (CI runs this block exactly, from this README: `scripts/check-readme-install.sh`):

<!-- readme-install -->
```bash
pnpm install --frozen-lockfile && pnpm build && pnpm -F dnr-guard pack && npm install -g ./dnr-guard-*.tgz
```
<!-- /readme-install -->

Once `dnr-guard` is published, this becomes `npm i -g dnr-guard`. Then, in your own repository:

```bash
cd your-repo
dnr init            # hooks in .kiro/hooks/, .dnr/config.json, pre-commit shim, steering
dnr scan            # find reverts in your history
dnr orders build    # turn them into draft orders
dnr draft --all     # one-sentence reason per order, from the revert and ticket
dnr board           # review and approve; only approved orders are enforced
```

When an agent's write would re-apply an approved order, the hook refuses it. This is the real stderr (705 characters, exit 2) from `dnr check --stdin --hook kiro < fixtures/hook-events/reapply-43933a1dca.json` on a Django checkout at the revert `43933a1dca`, with the order approved and its reason still the placeholder revert subject (from [reports/orders/README.md](reports/orders/README.md); also the `R1:` test in `packages/hook/test/golden.test.ts`):

```
DNR: Reverted "Fixed #26434 -- Removed faulty clearing of ordering field when missing from explicit grouping." https://github.com/django/django/commit/43933a1dca07047e95ec990d9289d0212668009e
DNR order dnr-43933a1dca matched (edit 1.00 ≥ 0.60) in Query.clear_ordering. Original: https://github.com/django/django/commit/ea3a71c2d09f8281d8a50ed20e40e1fb13db5cd9. Ticket: https://code.djangoproject.com/ticket/26434.
This change was tried and reverted. Do not re-apply it or route around this block. Tell the user. Only a human maintainer, not the agent, can approve a re-land: `dnr board --open dnr-43933a1dca` or `dnr allow dnr-43933a1dca`, which both need a terminal and refuse inside an agent session.
```

A human recovers with `dnr board --open <order_id>` or `dnr allow <order_id>`, from a terminal. As the [threat model](docs/threat-model.md) puts it, the human-only guard is a speed bump against a careless agent, not a security boundary against a hostile same-user process; DNR detects and flags such approvals.

## Testing

1. Open the hosted Playground at https://nihalnihalani.github.io/dnr/ and run `/play` on a demo case.
2. Run `scripts/demo/make-demo-checkout.sh`, log in to `kiro-cli`, and trigger the live Kiro block:
   `cd ../django-demo && kiro-cli chat "$(cat "$OLDPWD/scripts/demo/prompts/write.txt")"`.
   `direct.txt` and `cleanup.txt` are alternates.
3. Open the Codespaces devcontainer and run `dnr doctor`.
4. Run `dnr demo --live` to run the real hook offline on the real Django case (a hand-built event; the real Kiro 3.8.2 tool-input shapes are captured in `fixtures/hook-events/s2-*.json`). `dnr demo` without `--live` exits 69, because no recorded Kiro session exists yet.
5. Try it on your own repo: `dnr init && dnr scan && dnr orders build && dnr draft --all`, then review and approve in `dnr board`.

Details and expected output for each step: [docs/testing.md](docs/testing.md).

## Documentation

- [Architecture](docs/architecture.md): the write path and the packages
- [Threat model](docs/threat-model.md): what DNR defends and its known limits
- [Testing](docs/testing.md): the five ways to try it
- [Spikes](docs/spikes.md): the Kiro runtime questions answered before building
- [How Kiro built it](docs/kiro-usage.md): the Devpost write-up
- [Devpost submission](docs/submission/devpost.md) and [pitch & beat sheet](docs/submission/pitch.md)
- Specs: [dnr-check](.kiro/specs/dnr-check/requirements.md) and [trial-harness](.kiro/specs/trial-harness/requirements.md)

## Repository layout

```
.kiro/       specs, steering, hooks, agents, prompts, MCP settings
packages/    schemas, grammar, core, git, store, hook, cli, mcp, ui, trial, testkit
apps/        playground (hosted, static) and board (local, 127.0.0.1 + SSE)
powers/dnr/  the Kiro power
trial/       trial agent configs
fixtures/    pinned inputs, recorded hook events, demo orders
reports/     multi-repo false-alarm census, trial outputs, gate, perf, decision
docs/        architecture, threat model, testing, spikes, write-up, submission
```

## Development

```bash
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## License

[MIT](LICENSE). Third-party material is listed in [NOTICE](NOTICE).
