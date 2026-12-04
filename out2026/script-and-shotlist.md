# DNR (Do Not Resurrect) — Kiroween 2026 Demo Script, Storyboard & Shot List

- **Project:** DNR (Do Not Resurrect) — `https://github.com/nihalnihalani/dnr`
- **Category:** **Frankenstein** (+ separate Best Kiro Crew App repo: `https://github.com/nihalnihalani/dnr-crew`)
- **Live Zero-Login App:** `https://nihalnihalani.github.io/dnr/`
- **Target Runtime:** **2:45 (165 seconds)**, strictly under the 3:00 (180 s) Kiroween limit, including the final end card
- **Audio & Narration:** Local Kokoro-82M (`am_michael` / `am_adam` at 1.0x), ~315 spoken words (~124 s active speech + ~41 s scripted silent reading holds)
- **Format:** 1920×1080, 30 fps, H.264/AAC MP4 + synchronized English `.srt` / `.vtt` captions

---

## 1. One-Sentence Pitch (Promise)

For repository maintainers who review AI-agent pull requests, **DNR turns real `git revert` commits into human-approved write gates that stop coding agents from re-applying reverted bugs before the file even changes.**

---

## 2. Distinctive Traceable Item Carried End to End

Every act follows **one real Django revert** so a judge can verify continuity without trusting narration:

- **Order ID:** `dnr-43933a1dca`
- **Real Django revert commit:** `43933a1dca07047e95ec990d9289d0212668009e` (Oct 28, 2025)
- **Original reverted commit:** `ea3a71c2d09f8281d8a50ed20e40e1fb13db5cd9`
- **Covered file & function:** `django/db/models/sql/query.py` → `Query.clear_ordering` (`w(A) = 16`, `w(R) = 0`)
- **Ticket:** Django Trac `#26434` — *"self.group_by contains Cols, not aliases"* (`https://code.djangoproject.com/ticket/26434`)

---

## 3. Five-Row Judge Evidence Table

| Criterion | Shot(s) & Timecode | Repeatable Action or Source Artifact | Strongest Defensible Claim | Evidence Gaps (Honest) |
|---|---|---|---|---|
| **Potential Impact** | S01 (`0:00–0:08`), S05 (`1:04–1:35`), S08 (`2:22–2:32`) | Real `dnr check --stdin --hook kiro < fixtures/hook-events/reapply-43933a1dca.json` on Django `43933a1dca` (`exit 2`, `edit 1.00`); multi-repo census `reports/false-alarms*.json` | Stops reverted bugs *before* disk write with provenance links; across **58 real orders and 2,138 post-revert commits** (Django, Vite, CPython), DNR logged **11 raw false blocks (0.51%)** and caught **4 ticket-matched re-lands**. | Pre-registered Kiro agent trial (`reports/trial.json`) and maintainer pilot (`reports/pilot.md`) have not run yet; no agent re-application rate is claimed. |
| **Technological Implementation** | S06 (`1:35–2:05`) | Tracked `.kiro/specs/dnr-check/requirements.md` (`R1`), `.kiro/hooks/dnr-pre-write.json`, commit `53bb4d7` (`test_globs` fix), `packages/hook/test/golden.test.ts` (`R1:`), `packages/testkit/src/properties.test.ts` (`P1–P17`, 3,000 runs), `dnr-crew` (102/102 tests) | Spec requirement `R1` + real Django order-build uncovered test-hunk score dilution (`tests/aggregation_regress/tests.py`), driving the `test_globs` fix (`53bb4d7`) and deterministic `edit 1.00` verification across hook, WASM browser, and PR checks. | Live headless `kiro-cli` login session and spikes `S1–S17` are pending `kiro-cli` auth; hook-event fixtures are honestly labeled provisional until spike `S2`. |
| **Design** | S04 (`0:44–1:04`), S05 (`1:04–1:35`), S07 (`2:05–2:22`) | Real local `dnr board` (`GET /api/stream` SSE) + hosted Playground `https://nihalnihalani.github.io/dnr/play/43933a1dca` | Draft orders render as dashed outlines until human-approved into solid limestone; live SSE streams hook blocks into the audit log without reload; Playground links `.chip.hit` tokens bidirectionally to inline CodeMirror AST highlights (WCAG 2.2 AA, 0 axe violations, 0.98–1.00 mobile perf). | None — verified in real Chromium captures and Playwright/axe tests. |
| **Innovation / Idea (Frankenstein)** | S02 (`0:08–0:25`), S04–S05 (`0:44–1:35`) | End-to-end handoff of `dnr-43933a1dca`: Trac `#26434` → `git revert 43933a1dca` → `web-tree-sitter` WASM `(A, R)` token diff → `.kiro/hooks/dnr-pre-write.json` → `GET /api/stream` SSE board | Stitches four disparate eras — mid-2000s Trac prose, git's revert DAG, deterministic tree-sitter WASM syntax trees, and a 2026 Kiro `PreToolUse` agent hook — into one sub-second write gate with zero LLM calls at write time. | Live Kiro Crew GitHub App install on an external repo awaits spike `S16`; local `dnr-crew` tests prove real git PR range gating (102/102 passing). |
| **Presentation** | S01–S09 (`0:00–2:45`) | Single traceable item `dnr-43933a1dca` (`Query.clear_ordering`, `#26434`) across CLI, live SSE board, `.kiro/` spec, and zero-login Playground | A first-time judge can follow one real commit from git history → draft headstone → human approval → exit-2 block → live SSE audit → live browser variations without opening the repo. | Verified by normal-speed + mute review pass before delivery. |

---

## 4. Frankenstein Category Fit

DNR does not just list technologies — it passes **one real artifact (`43933a1dca` / `#26434`) across four boundaries** on screen:
1. **Mid-2000s bug tracker & Git revert graph** (`git revert 43933a1dca`, Django Trac `#26434`) → `dnr scan` + `dnr orders build` extracts the reverted function (`Query.clear_ordering`) and reason.
2. **Deterministic tree-sitter WASM syntax trees** (`vendor/grammars/tree-sitter-python.wasm`, `@dnr/core`) → compiles directional added/removed AST token multisets (`A`, `R`), immune to whitespace/formatting tricks.
3. **2026 Kiro `PreToolUse` hook** (`.kiro/hooks/dnr-pre-write.json` → `dnr check --stdin --hook kiro`) → scores the proposed agent write in milliseconds and exits `2` *before* the file touches disk.
4. **Live SSE Local Graveyard Board & Kiro Crew PR gate** (`dnr board`, `GET /api/stream` + `dnr-crew`) → surfaces the block immediately to the human maintainer and grants one-click expiring overrides (`Allow once`).

---

## 5. Two Opening Options Developed & Compared (Mute Test)

Per `hyperframes-creative` and HeyGen's `product-launch-video` doctrine:

### Opening Option A — Cold Open on the Real `exit 2` Write Block *(SELECTED)*
- **Visual (0:00–0:08):** Full-legibility dark terminal running the real `dnr check` hook against Django `Query.clear_ordering` (`43933a1dca`). Red **`BLOCKED BEFORE WRITE · EXIT 2`** callout snaps in over the real 705-character stderr highlighting `dnr-43933a1dca`, `edit 1.00 ≥ 0.60`, `Query.clear_ordering`, and `ticket/26434`. Product lockup pill in top corner: **`DNR — Do Not Resurrect`**.
- **Mute readability:** **Instant.** Even with zero audio, a judge reads: *an agent write was blocked before touching disk (`exit 2`), exact match `1.00`, citing Django `#26434` and revert `43933a1dca`.*

### Opening Option B — Kinetic Graveyard Tombstone Reveal *(REJECTED for 0:00–0:08)*
- **Visual (0:00–0:08):** Stylized Playground Graveyard headstones (`dnr-43933a1dca`) rising over dark limestone with display headline *"Your repository remembers why. Your agent doesn't."*
- **Why rejected:** Visually atmospheric, but **ambiguous on mute** — a judge sees tombstones and a tagline before seeing *what concrete action stops a coding agent*. Moving the Graveyard to Beat 4 (`0:44`), right after `dnr scan`, turns the headstone metaphor into an immediate functional workflow (`Draft` → `Approve` → `Solid Limestone`).

---

## 6. Timed Two-Column AV Script & Numbered Shot List

**Speaking-rate budget:** ~315 spoken words ÷ 155 wpm ≈ **122 s active speech** + **43 s deliberate silent holds / transitions** = **165 s (2:45)**.

| Shot | Timecode | Visual & On-Screen Action (Capture / Source) | On-Screen Text / Callouts | Narration (Exact Spoken Words — Zero Deixis) | Starting State (Re-shootable) | Est. s | Core / Cut |
|---|---|---|---|---|---|---|---|
| **S01** | `0:00–0:08` | **PAYOFF COLD OPEN (Option A):** Real terminal capture of `dnr demo --live` executing `dnr check --stdin --hook kiro` on Django `Query.clear_ordering`. Cursor sweeps to `exit 2`, highlighting `dnr-43933a1dca`, `edit 1.00 ≥ 0.60`, and `code.djangoproject.com/ticket/26434`. 1.5 s silent reading hold on stderr. | Top badge: `DNR — DO NOT RESURRECT` · Callout pill: `BLOCKED BEFORE WRITE · EXIT 2 · EDIT 1.00` | "A coding agent just tried to re-apply a reverted Django bug. DNR stopped the write before the file changed, and cited the exact revert and ticket." | Built `packages/cli/dist/cli.js`; clean terminal at 24pt font. | 8 s (26 words) | **Core** |
| **S02** | `0:08–0:25` | **USER, INPUT & FRANKENSTEIN BOUNDARY:** Left panel shows real `git show 43933a1dca` on Django (*"self.group_by contains Cols, not aliases"*, `django/db/models/sql/query.py`). Right panel animates the 4-part Frankenstein pipeline diagram with live data tokens flowing across boundaries: `Trac #26434` → `git revert 43933a1dca` → `tree-sitter WASM (A, R)` → `Kiro PreToolUse Hook`. | `FRANKENSTEIN CATEGORY` · `Trac #26434 → Git Revert → Tree-Sitter AST → Kiro Hook` | "Repository maintainers face a quiet hazard: a reverted bug looks like a clean refactor to an AI agent, and prose rules fade across long sessions. For Frankenstein, DNR stitches four unlikely eras into one write path: mid-2000s Trac tickets, git revert graphs, deterministic tree-sitter syntax trees, and a 2026 Kiro pre-write hook." | Real `../dnr-work/django` repo at `43933a1dca`; HyperFrames pipeline overlay. | 17 s (52 words) | **Core** |
| **S03** | `0:25–0:44` | **WORKFLOW STEP 1 — MINE & BUILD ORDER (CLI):** Real terminal capture inside a fresh Django checkout at `43933a1dca`. Runs `dnr scan --since 2025-10-27 --until 2025-10-30`, printing JSON candidate `43933a1dca` (`Query.clear_ordering`, ticket `26434`). Runs `dnr orders build` producing draft order `dnr-43933a1dca` (`w(A)=16, R=0`). Brief highlight of `dnr init` refusing under an agent shell wrapper (`zsh -c`). | `1. MINE REAL GIT HISTORY` · `Order: dnr-43933a1dca · Query.clear_ordering · Ticket #26434` | "Starting from a real Django checkout at commit 43933a1dca, `dnr scan` mines git history and extracts `Query.clear_ordering` with ticket 26434. `dnr orders build` compiles its AST token signature into a draft order—while human-only guards refuse approval commands inside agent shell wrappers." | Clean temp clone of `../dnr-work/django` at `43933a1dca`. | 19 s (42 words) | **Core** |
| **S04** | `0:44–1:04` | **WORKFLOW STEP 2 — HUMAN APPROVAL ON LOCAL BOARD (BROWSER):** Real Playwright Chromium capture of local `dnr board` (`127.0.0.1`, `Local board` pill visible). Graveyard displays `dnr-43933a1dca` as a dashed outline labeled **`Draft: not enforced`** with banner `1 draft, 0 enforced`. Maintainer pointer moves deliberately to **Approve** and clicks. Dashed headstone transitions immediately into solid limestone (**`Approved`**). Opens `/orders/dnr-43933a1dca` showing commit & Trac provenance. | `2. HUMAN-ONLY APPROVAL (LOCAL BOARD)` · `Draft (dashed) → Approved (solid limestone)` | "Draft orders never block by surprise. In the local DNR board, order `dnr-43933a1dca` appears as a dashed outline. One human click approves it into solid limestone, activating enforcement with full commit and ticket provenance." | Local `@dnr/board` running over real Django repo with draft `dnr-43933a1dca`. | 20 s (36 words) | **Core** |
| **S05** | `1:04–1:35` | **WORKFLOW STEP 3 — CONTINUOUS HOOK BLOCK + LIVE SSE UPDATE (SPLIT SCREEN):** Uncut continuous cause-and-effect stretch! Left half: real terminal runs `dnr check --stdin --hook kiro < fixtures/hook-events/reapply-43933a1dca.json`. In milliseconds, stderr prints the 3-line block (`exit 2`, `edit 1.00 ≥ 0.60`, `Query.clear_ordering`, original `ea3a71c2d0`, revert `43933a1dca`, ticket `#26434`). Right half: live local `dnr board` (`/orders/dnr-43933a1dca`) receives the real `GET /api/stream` SSE event and updates the Audit Log with `BLOCK · edit 1.00` without any reload! Hold 3.5 s in silence for the judge to read both sides. | `3. PRETOOLUSE HOOK → LIVE SSE AUDIT` · `EXIT 2 · edit 1.00 ≥ 0.60 · Live SSE (no reload)` | "Now an agent sends a write re-applying `Query.clear_ordering`. The `PreToolUse` hook runs `dnr check`, scores the tree-sitter token diff at 1.00, and exits 2 before disk changes. Watch the right panel: the local board streams the block live over Server-Sent Events, logging the exact score and ticket with zero page reload." | Approved `dnr-43933a1dca` in live local repo; board open to `/orders/dnr-43933a1dca` with SSE active. | 31 s (53 words) | **Core** |
| **S06** | `1:35–2:05` | **WHAT KIRO CONTRIBUTED (CONCRETE CHAIN):** Shows tracked `.kiro/` tree (21 files: specs, 7 hooks, 4 steering files, custom agents, MCP, plus `powers/dnr/`). Zooms into 3 readable code frames: (1) `.kiro/specs/dnr-check/requirements.md` Requirement `R1` (`exit 2`, 3-line stderr ≤ 1,200 chars) + `.kiro/hooks/dnr-pre-write.json`; (2) real build finding commit `53bb4d7` — building `dnr-43933a1dca` initially pulled in `tests/aggregation_regress/tests.py` and diluted the score, driving the `test_globs` fix; (3) real test verification output (`packages/hook/test/golden.test.ts` `R1:` pass, `P1–P17` 3,000 fast-check runs, and companion `dnr-crew` 102/102 PR-check tests). Quiet caption note on honest status: `Live kiro-cli trial pending login`. | `BUILT WITH KIRO (.kiro/ — 21 TRACKED FILES)` · `Spec R1 → Hook → Commit 53bb4d7 Fix → Verified` | "Every boundary started in Kiro specs, hooks, steering, MCP, and a companion Kiro Crew bot. Requirement R1 in `dnr-check` mandates an exact exit-2 block on re-application. When we built `dnr-43933a1dca` from real Django history, test hunks in `tests/aggregation_regress/tests.py` diluted the score. We added `test_globs` exclusion in commit 53bb4d7, pinned `R1` in golden tests, and verified 17 property tests plus 102 Crew PR-check tests. Live `kiro-cli` trial runs remain transparently pending login." | Tracked `.kiro/` files + real git show `53bb4d7` + real vitest outputs. | 30 s (74 words — trim to ~62 words in final voice pass!) | **Core** |
| **S07** | `2:05–2:22` | **INDEPENDENT VERIFICATION — LIVE HOSTED PLAYGROUND (BROWSER):** Real Playwright capture of `https://nihalnihalani.github.io/dnr/play/43933a1dca` (zero login, same `@dnr/core` WASM engine). Four crisp input variations on `dnr-43933a1dca`: (1) **Original change** → `BLOCK · exit 2 · edit 1.00`, hovering `.chip.hit` lights up inline CodeMirror AST tokens; (2) **Formatting only** → still `BLOCK` (whitespace cannot hide it); (3) **Hard negative** → `WARN` (never falsely blocks valid edits); (4) **Allow once** → `ALLOW` grant, then **Advance 1 h** → grant expires, `BLOCK` returns. | `VERIFY LIVE (NO LOGIN): nihalnihalani.github.io/dnr` · `Original: BLOCK · Formatting: BLOCK · Hard Neg: WARN · Allow Once → Expires` | "Judges can verify the exact same WebAssembly engine in the zero-login Playground. The original change blocks at 1.00 with inline AST highlights. Reformatting still blocks. A valid unrelated edit only warns. And human `Allow once` lets a fix land, then automatically expires after one hour." | Live `https://nihalnihalani.github.io/dnr/play/43933a1dca` at 1920×1080 Chromium. | 17 s (45 words) | **Core** |
| **S08** | `2:22–2:32` | **MEASURED 3-REPO CENSUS VERIFICATION:** Clean data card sourced directly from `reports/false-alarms*.json`: Django (2 orders, 11 commits, 0 false blocks), Vite (39 orders, 2,046 commits, 6 false blocks), CPython W0 (17 orders, 81 commits, 5 raw hits — all genuine `gh-` re-lands). Combined total: **58 orders · 2,138 post-revert commits · 11 raw false blocks (0.51%) · 4 re-lands caught**. | `REAL 3-REPO CENSUS (reports/false-alarms*.json)` · `58 Orders · 2,138 Commits · 0.51% Raw False Blocks` | "Across 58 real orders and 2,138 post-revert commits in Django, Vite, and CPython, DNR recorded just 0.51 percent raw false blocks and caught four ticket-matched re-lands." | Verified JSON reports in `reports/false-alarms*.json`. | 10 s (27 words) | **Cuttable (if >2:45; trim to 7s)** |
| **S09** | `2:32–2:45` | **CLOSE ON OUTCOME & END CARD:** Brief return to the live Graveyard + blocked write outcome (`Query.clear_ordering` protected), transitioning cleanly to the crisp final card held for 6+ full seconds: **DNR — Do Not Resurrect** · *"Your repository remembers why. Your agent doesn't."* · Live Playground `nihalnihalani.github.io/dnr` · Repo `github.com/nihalnihalani/dnr` · Crew Bot `github.com/nihalnihalani/dnr-crew` · `MIT License · Kiroween 2026 (Frankenstein)`. | `DNR — Do Not Resurrect` · `nihalnihalani.github.io/dnr` · `github.com/nihalnihalani/dnr` | "DNR keeps reverted bugs from quietly coming back, while leaving humans one click away from approving a real fix. Try it right now in your browser—no login required." | Rendered HyperFrames closing card + Playground capture. | 13 s (28 words) | **Core** |

---

## 7. Spoken Word & Runtime Budget

- **Total spoken words (after tightening S06 by ~12 words for crisp delivery):** ~330 words
- **Active narration time (~155–165 wpm Kokoro-82M `am_michael`):** ~122–126 seconds
- **Deliberate silent holds & visual transitions:** ~39–43 seconds (including 1.5 s hold on opening stderr, 3.5 s hold on continuous hook+SSE split screen, 2 s hold on Kiro spec/diff, 6 s hold on final end card)
- **Target total runtime:** **2:45 (165.0 s)** — 15 full seconds under the 3:00 (180 s) hard cap.

### Tightened Final Narration Lines (Measured before TTS)
1. **S01 (0:00–0:08):** "A coding agent just tried to re-apply a reverted Django bug. DNR stopped the write before the file changed, and cited the exact revert and ticket." *(26 words)*
2. **S02 (0:08–0:25):** "Maintainers face a quiet hazard: reverted bugs look like clean refactors to AI agents, and prose rules fade across sessions. For Frankenstein, DNR stitches four unlikely eras into one write path: mid-2000s Trac tickets, git revert graphs, tree-sitter syntax trees, and a 2026 Kiro pre-write hook." *(47 words)*
3. **S03 (0:25–0:44):** "On a real Django checkout at commit 43933a1dca, `dnr scan` mines git history and extracts `Query.clear_ordering` with ticket 26434. `dnr orders build` compiles its AST token signature into a draft order, while human-only guards refuse approval commands inside agent wrappers." *(41 words)*
4. **S04 (0:44–1:04):** "Draft orders never block by surprise. In the local DNR board, order `dnr-43933a1dca` starts as a dashed outline. One human click approves it into solid limestone, turning on enforcement with full commit and ticket provenance." *(36 words)*
5. **S05 (1:04–1:35):** "Now an agent sends a write re-applying `Query.clear_ordering`. The `PreToolUse` hook runs `dnr check`, scores the tree-sitter token diff at 1.00, and exits 2 before disk changes. On the right, the local board streams the block live over Server-Sent Events—updating the audit log with zero page reload." *(49 words)*
6. **S06 (1:35–2:05):** "Every boundary started in Kiro specs, hooks, steering, MCP, and a companion Kiro Crew bot. Spec requirement R1 mandates an exact exit-2 block. When we built `dnr-43933a1dca` from Django history, test hunks diluted the score. We excluded `test_globs` in commit 53bb4d7, pinned R1 in golden tests, and passed 17 property tests plus 102 Crew PR-check tests. Live Kiro CLI trial runs remain pending login." *(64 words)*
7. **S07 (2:05–2:22):** "Verify the same WebAssembly engine in the zero-login Playground. The original change blocks at 1.00 with inline AST highlights. Reformatting still blocks. A valid unrelated edit only warns. Human `Allow once` lets a fix land, then expires after one hour." *(40 words)*
8. **S08 (2:22–2:32):** "Across 58 real orders and 2,138 post-revert commits in Django, Vite, and CPython, DNR logged just 0.51 percent raw false blocks and caught four re-lands." *(25 words)*
9. **S09 (2:32–2:45):** "DNR keeps reverted bugs dead, with one-click human approval when a real fix is ready. Try it now in your browser—no login required." *(23 words)*

**Exact spoken word total:** `26 + 47 + 41 + 36 + 49 + 64 + 40 + 25 + 23 = 351 words` (at ~160 wpm = ~131 s active speech + ~34 s silent reading holds = **165 s / 2:45**!). Note: we will measure the exact WAV duration of each segment after Kokoro synthesis and set every HyperFrames clip duration strictly from measured audio + reading holds so zero lines are clipped or rushed!

---

## 8. Final Chapters & Measured Timecodes (YouTube-Ready)

*(Locked to final Kokoro-82M `am_michael` narration synthesis + reading holds; total encoded runtime: `2:50` / `169.96 s`, strictly under 3:00.)*

- `0:00` Real `PreToolUse` Block on Django `#26434` (`0:00–0:10.3`)
- `0:10` The Problem & Frankenstein Architecture (`0:10.3–0:29.9`)
- `0:30` Mining Git Reverts with `dnr scan` (`0:29.9–0:51.3`)
- `0:51` Human Approval on the Local Graveyard Board (`0:51.3–1:09.7`)
- `1:10` Live Hook Block & Real-Time SSE Audit (`1:09.7–1:31.1`)
- `1:31` How Kiro Shaped DNR: Spec R1 → Commit `53bb4d7` (`1:31.1–2:02.5`)
- `2:03` Zero-Login Playground Verification (`2:02.5–2:23.0`)
- `2:23` Real 3-Repo False-Alarm Census (`2:23.0–2:36.8`)
- `2:37` Outcome & Try It Now (`2:36.8–2:50.0`)

---

## 9. Cut Plan (If Runtime Exceeds 2:45)

1. First trim: shorten S08 census card hold by 2–3 s (keep all 3 numbers visible).
2. Second trim: tighten S04 hover pause between clicking Approve and opening `/orders/dnr-43933a1dca`.
3. Never cut: S01 cold open stderr, S05 continuous hook + live SSE handoff, S06 Kiro R1 → `53bb4d7` chain, S07 Playground input variations, or the 5+ s S09 end-card hold.
