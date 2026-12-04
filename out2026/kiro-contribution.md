# How the Team Built DNR with Kiro — Evidence-Backed Account

Every claim below links directly to tracked files, commits, and test outputs in `https://github.com/nihalnihalani/dnr` (and companion repo `https://github.com/nihalnihalani/dnr-crew`). Anything not yet executed against a live `kiro-cli` session is explicitly marked **pending**.

---

## 1. Tracked Kiro Surfaces in This Repository

The repository root tracks **21 files under `.kiro/`** (verified not excluded by `.gitignore` via `scripts/submission/check.sh`), plus a Kiro power under `powers/dnr/` and a separate public Kiro Crew repository (`nihalnihalani/dnr-crew`, 2 `.kiro/` entries):

| Kiro Surface | Tracked Files in Repo | Concrete Role in DNR | Validation Status |
|---|---|---|---|
| **Specs (EARS Requirements, Design & Tasks)** | `.kiro/specs/dnr-check/{requirements,design,tasks}.md`<br>`.kiro/specs/trial-harness/{requirements,design,tasks}.md` | Normative requirements `R1–R15` and properties `P1–P17` governing the matcher, hooks, shell guard, board auth, MCP server, and pre-registered trial harness; task checkboxes trace directly to commit SHAs. | All `dnr-check` implementation tasks verified by Vitest + Playwright; running spec mode inside Kiro IDE is **pending** spike `S14`. |
| **Hooks (6 Product + 1 Dev Hook)** | `.kiro/hooks/dnr-pre-write.json`, `dnr-post-write.json`, `dnr-guard-shell.json`, `dnr-post-shell.json`, `dnr-session-start.json`, `dnr-stop-backstop.json`, `dev-core-tests-on-save.json` | Connects Kiro's `PreToolUse` (`write` and shell), `PostToolUse`, `SessionStart`, and `Stop` lifecycle events to `dnr check`, `dnr guard-shell`, and `dnr session`. `dev-core-tests-on-save.json` runs core tests on saves under `packages/core/`. | Tested end-to-end by piping hook-event JSON into the built `dnr` binary (`packages/hook/test/golden.test.ts`, 11/11 passing); event fixtures are honestly marked provisional until spike `S2` (needs `kiro-cli` login). |
| **Steering** | `.kiro/steering/{product,tech,hook-contracts,trial-integrity}.md`<br>Shipped user template: `packages/cli/templates/steering/dnr.md` | Enforces architectural invariants (*"steering advises, hooks enforce"*, fail-open on internal DNR errors, fail-closed on tampered DNR state, explicit tracking of verified vs. spike-pending hook contracts). | Active and tracked in repo; shipped to user repos by `dnr init`. |
| **Custom Agents & Prompts** | `.kiro/agents/{dnr-drafter,dnr-gate-1b}.json`, `.kiro/prompts/drafter.md`, `trial/agents/trial-{B,H,L,S,T,U,probe}.json` | Tool-less `dnr-drafter` summarizes revert + ticket into a one-sentence reason; `dnr-gate-1b` handles Gate 1b retry; 7 trial agent configs define the pre-registered trial arms. | Schemas & configs validated; model pin and live agent-config hook firing are **pending** Phase 0 / spike `S10`. |
| **MCP Server** | `.kiro/settings/mcp.json`, `packages/mcp/` | Exposes two read-only tools (`explain_function`, `list_orders_for_file`) over stdio so an agent can inspect why a function has an active order before editing it. | Stdio integration tests passing (`packages/mcp/test/mcp.test.ts`); live Kiro session invocation **pending** Phase 12. |
| **Kiro Power** | `powers/dnr/{POWER.md,plugin.json,mcp.json,skills/dnr-guard/SKILL.md}` | Packages DNR's MCP tools and guard skill as an installable Kiro Power. | Files tracked and linted; verifying which power manifest format loads in `kiro-cli` is **pending** spike `S9`. |
| **Kiro Crew Companion Bot** | `https://github.com/nihalnihalani/dnr-crew` (`.kiro/`, `action.yml`, `src/`, `test/`) | Enforces approved base-branch DNR orders across GitHub pull request commit ranges and whole-PR diffs, with HMAC-verified `/dnr allow` overrides. | **102/102 tests passing** (`test/scan.test.ts` runs real `git` + real `dnr` binary on PR ranges); live Crew GitHub App install **pending** spike `S16`. |

---

## 2. Specific Engineering Decisions Driven by Kiro Specs, Hooks & Verification

Rather than treating `.kiro/` files as post-hoc documentation, building against the EARS acceptance criteria in `.kiro/specs/dnr-check/requirements.md` and testing against real Django history (`43933a1dca`) forced concrete architectural fixes:

### Decision 1 (Featured in Demo Video at `1:31–2:02`): Test-Hunk Score Dilution (`commit 53bb4d7`)
- **The Kiro spec constraint:** `Requirement R1` in `.kiro/specs/dnr-check/requirements.md` specifies that an exact re-application of an approved order must block with `exit 2`, edit score `≥ 0.60`, and the 3-line §6 stderr (`≤ 1,200` chars).
- **What broke when we built the real order:** When we ran `dnr orders build` on Django's real revert `43933a1dca`, the original commit `ea3a71c2d0` touched both `django/db/models/sql/query.py` *and* `tests/aggregation_regress/tests.py`. Including the 19-line test hunk inside the order diluted the production-code edit score when an agent only edited `query.py`.
- **The fix (`commit 53bb4d7`):** Updated `packages/core/src/build-order.ts` (`extractUnitChanges`) to exclude `DEFAULT_TEST_GLOBS` paths via `isTestPath(...)`. Now `dnr-43933a1dca` isolates the single unit `Query.clear_ordering` (`|A| = 31` tokens, `w(A) = 16`, `w(R) = 0`), scoring an exact **`1.00`** on re-application.
- **How we verified it:** Pinned the real Django texts in `packages/core/src/__tests__/django-43933a1dca.test.ts` and the full end-to-end hook run in `packages/hook/test/golden.test.ts` (`R1: a stdin event that re-applies 43933a1dca on a checkout at the revert exits 2 with the §6 stderr` — passing in `557 ms`).

### Decision 2: Wrong Method Named in Initial Plan (`commit 9a951a2`)
- **Finding:** The initial build plan assumed Django `43933a1dca` modified `Query.set_group_by`. Running `dnr orders build` on the real git checkout proved the diff lives in **`Query.clear_ordering`**.
- **Action:** Corrected all specs, steering docs, demo prompts (`scripts/demo/prompts/`), and stderr expectations in `9a951a2`, recorded in `reports/orders/README.md`.

### Decision 3: macOS Case-Insensitive Path Bypass & Tamper Resistance (`commit b3f4301`, `5dc0a30`)
- **Finding:** Security review against Requirement `R6` (protected globs) revealed that writing `Django/db/models/sql/query.py` on macOS's case-insensitive filesystem bypassed order matching and Stop checks.
- **Action:** Implemented on-disk canonical path resolution + case-folding on case-insensitive filesystems, locked orders/config reads to `HEAD` when the working tree is tampered with, protected the `node` binary invoked by hooks (`5dc0a30`), and added regression tests for every bypass vector (`docs/threat-model.md`).

### Decision 4: Browser–Hook Parity Caught a Real Engine Listing Bug (`commit 292e43b`)
- **Finding:** Property `P9` in `.kiro/specs/dnr-check/requirements.md` requires byte-for-byte parity between the hosted WASM Playground (`@dnr/core` in browser) and the native CLI (`dnr check --file`). Running `apps/playground/tests/parity.spec.ts` across Chromium, Firefox, and WebKit caught a real mismatch in matched-unit listing.
- **Action:** Fixed the shared `@dnr/core` reporting path (`292e43b`) so browser and CLI outputs match identically.

### Decision 5: Honest Property-Based Testing Record (`reports/property-failures.md`)
- **Finding:** The 17 fast-check properties (`P1–P17` in `packages/testkit/src/properties.test.ts`) caught two oracle/generator bugs on initial runs (`P1` writing to an uncovered file; `P15` emitting an implicit Python `pass` token). Neither was an engine defect—both are recorded transparently in `reports/property-failures.md`, and the suite passes at both 500 runs and **3,000 runs** (exceeding the 2,000-run nightly CI target).

---

## 3. Clear Separation of Hackathon Product vs. Demo Production Tools

- **Built for DNR (the hackathon application):** TypeScript monorepo (`packages/core`, `packages/hook`, `packages/cli`, `packages/git`, `packages/store`, `packages/mcp`, `packages/ui`, `packages/trial`, `packages/testkit`, `apps/board`, `apps/playground`), `.kiro/` specs/hooks/steering/agents/MCP, `powers/dnr/`, and `dnr-crew`.
- **Used only to produce the submission demo film (not part of DNR runtime):** Playwright Chromium (recording live browser interactions on the real local board and hosted Playground), HyperFrames CLI (deterministic 1080p frame composition), local Kokoro-82M TTS (voiceover synthesis), Python `numpy` (original procedural ambient audio bed), and FFmpeg (transcoding and final audio/video verification).
- **Live Kiro items run on 2026-12-04 (`kiro-cli` 3.8.2, logged in):** spikes S1, S2, S4, S7, S11, S12 and S13 answered, and S3, S5 and S15 headless only ([docs/spikes.md](https://github.com/nihalnihalani/dnr/blob/main/docs/spikes.md)), plus the exploratory agent pilot in [reports/agent-pilot/](https://github.com/nihalnihalani/dnr/blob/main/reports/agent-pilot/README.md). In the pilot, 2 of 12 "re-filed ticket" runs re-applied a reverted change, DNR matched both, and there were 0 false matches in 30 runs.
- **Still pending (explicitly disclosed):** the pre-registered Kiro agent trial (`reports/trial.json`, which needs outside labelers), IDE spec-mode execution, the power format (S9), agent-config resolution (S10), IDE/Web hooks (S14), the live Crew GitHub App session (S16) and the permissions backstop (S17).
