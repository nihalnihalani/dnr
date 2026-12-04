# DNR (Do Not Resurrect) — Devpost Project Description

> **"Your repository remembers why. Your agent doesn't."**

- **Category:** Frankenstein (+ Best Kiro Crew App bonus repo: `https://github.com/nihalnihalani/dnr-crew`)
- **Live Zero-Login Playground:** `https://nihalnihalani.github.io/dnr/`
- **Main Repository (MIT):** `https://github.com/nihalnihalani/dnr`
- **Companion Crew PR Bot (MIT):** `https://github.com/nihalnihalani/dnr-crew`

---

## What It Does

**DNR (Do Not Resurrect)** turns a repository's real `git revert` history into human-approved **do-not-resurrect orders** that stop AI coding agents from re-applying reverted bugs *before* the file ever touches disk.

A change that broke production and was reverted six months ago often looks like a reasonable cleanup to an AI coding agent that never read the bug tracker. Empirical studies confirm why prose instructions alone cannot prevent this: coding-agent PRs contain reverts in up to 7.6% of PRs ([Oukhay et al., MSR 2026](https://dl.acm.org/doi/10.1145/3793302.3793587)), multi-turn constraint compliance collapses across sessions ([MTAC-IFBench](https://arxiv.org/abs/2609.14992)), and models routinely violate rules they can verbatim recall ([DriftBench](https://arxiv.org/abs/2604.28031)).

DNR replaces fragile prompt reminders with a deterministic, millisecond write gate:

1. **Mine & Compile Orders (`dnr scan`, `dnr orders build`):** Walks real git revert commits, maps each reverted diff to language-aware function/class units using `web-tree-sitter` WASM grammars (`Python` and `TypeScript`), and compiles directional added/removed AST token multisets `(A, R)`—immune to whitespace and formatting disguises.
2. **Human-Only Approval (`dnr board`, `dnr orders approve`):** Newly built orders begin as **Draft (not enforced)** dashed headstones in the local Graveyard board (`127.0.0.1`). Approval commands enforce human TTY/process-ancestry guards and refuse execution inside agent shell wrappers. Clicking **Approve** turns the headstone into solid limestone and activates enforcement.
3. **Pre-Write Enforcement (`PreToolUse` Hook):** When an agent's write would re-apply an approved order (edit score `≥ 0.60`, with two-sided matching when both additions and removals exist), `.kiro/hooks/dnr-pre-write.json` invokes `dnr check --stdin --hook kiro`, exits `2` *before* the file changes, and prints a structured 3-line reason linking the original commit, the revert commit, and the original issue ticket.
4. **Live SSE Audit & Expiring Human Overrides (`GET /api/stream`, `dnr allow`):** The local board streams `.dnr/orders/` and `.dnr/events.jsonl` updates over cookie-authenticated Server-Sent Events (`GET /api/stream`), displaying every hook block in real time with zero page reload. When a maintainer actually wants to land a fixed version, **Allow once** grants a 1-hour session-scoped override that expires automatically.
5. **Zero-Login Browser Playground & Kiro Crew PR Gate:** Judges can test the exact same `@dnr/core` WebAssembly engine in any browser at `https://nihalnihalani.github.io/dnr/play/43933a1dca` (Dark & Daylight themes, WCAG 2.2 AA with 0 axe-core violations, bidirectional `.chip.hit` ↔ CodeMirror inline AST highlights, `Diff vs baseline`). For pull requests, our companion `dnr-crew` repository (`https://github.com/nihalnihalani/dnr-crew`) runs whole-range PR checks against real git history with HMAC-verified `/dnr allow` overrides.

---

## Why Frankenstein

DNR stitches four seemingly incompatible eras into a single deterministic write path—and passes one real Django revert (`43933a1dca` / Trac `#26434`, `Query.clear_ordering`) across every boundary:

1. **Mid-2000s bug-tracker prose** (Django Trac Ticket `#26434`: *"self.group_by contains Cols, not aliases"*)
2. **Git's revert DAG** (`43933a1dca` reverting `ea3a71c2d0`)
3. **Deterministic tree-sitter WASM syntax trees** (`@dnr/core` token multiset scoring in milliseconds, zero LLM calls at write time)
4. **A 2026 Kiro `PreToolUse` agent hook + Live SSE Graveyard Board**

---

## Verified Evidence & Honest Scope

Every figure below comes directly from real commands run against real open-source repositories (no mocks, no seeded demo outputs):

- **End-to-end Django `#26434` block (`43933a1dca`):** `dnr demo --live` and `packages/hook/test/golden.test.ts` (`R1:`) exit `2` with `edit 1.00 ≥ 0.60` in `Query.clear_ordering` (~212 ms real hook run including fresh session baseline creation).
- **Real 3-repository false-alarm census (`reports/false-alarms*.json`, threshold `0.60`):**
  - **Django (Python):** 2 orders, 11 post-revert commits → **0** false blocks (**0.00%**)
  - **Vite (TypeScript):** 39 orders, 2,046 post-revert commits → **6** false blocks (**0.29%**), **2** ticket-matched re-lands caught
  - **CPython W0 (2023–2025):** 17 orders, 81 post-revert commits → **5\*** raw false blocks (**6.17%\***), **2** ticket-matched re-lands caught *(all 5 raw hits scored `1.00` and were genuine re-lands using CPython's `gh-` prefix)*
  - **Combined:** **58 real orders · 2,138 post-revert commits · 11 raw false blocks (0.51%) · 4 ticket-matched re-lands caught.**
- **Property & PR-gate suites:** `P1–P17` fast-check property tests pass at 3,000 runs (`packages/testkit/src/properties.test.ts`); companion `dnr-crew` passes **102/102 tests** including real git PR range scans.
- **Live headless Kiro spikes (`kiro-cli` 3.8.2, [docs/spikes.md](https://github.com/nihalnihalani/dnr/blob/main/docs/spikes.md)):**
  - An exit-2 `PreToolUse` hook blocks writes under `--trust-all-tools`, both as a hook file and inside an agent config.
  - The real tool inputs were captured into `fixtures/hook-events/s2-*.json`.
  - They exposed a fail-open, now fixed with regression tests: `delete_file` sends `targetFile`, which DNR didn't read. We also found that an `ask` decision is auto-approved headless and that hook timeouts fail open, so DNR keeps `deny` as the default.
- **Exploratory Kiro agent pilot ([reports/agent-pilot/](https://github.com/nihalnihalani/dnr/blob/main/reports/agent-pilot/README.md)):**
  - **Setup:** a real `kiro-cli` agent (`claude-sonnet-5.5`) ran in history-free snapshots of the 6 mined Django reverts that have a valid restored-test oracle.
  - **Asked to "clean up" a function:** it re-applied nothing (**0 of 18** runs).
  - **Given the original change's own description:** it rebuilt Django's reverted `constant_time_compare()` deprecation across six files in **2 of 12** runs. The revert's restored tests confirm it.
  - **DNR's matcher** flagged both (edit 0.90) with **0 false matches** in 30 runs.
  - **Most of those writes went through shell commands**, not Kiro's file tools, which is why DNR also has a shell guard and an end-of-turn Stop check.
  - It is not pre-registered, so no rate is claimed.
- **Transparent pending scope:** the pre-registered Kiro agent trial (`reports/trial.json`) needs outside human labelers and has not run. The maintainer pilot (`reports/pilot.md`), live Crew GitHub App acceptance (spike `S16`) and the IDE/Web/power spikes (`S9`, `S10`, `S14`, `S17`) are still pending. Known security boundaries (DNR is an honest speed bump against careless agent regressions, not an OS kernel sandbox against a hostile same-user process) are documented in full in `docs/threat-model.md`.
