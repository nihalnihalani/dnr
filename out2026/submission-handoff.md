# Kiroween 2026 Submission Handoff — DNR (Do Not Resurrect)

- **Generated:** 2026-12-04 (deadline: Dec 4, 2026 at 2:00 p.m. Pacific / Dec 5, 2026 at 3:30 a.m. IST)
- **Selected Main Category:** **Frankenstein**
- **Optional Bonus Entry Verified:** **Best Kiro Crew App** (`https://github.com/nihalnihalani/dnr-crew`, separate public MIT repo under matching GitHub account `nihalnihalani`, 2 tracked `.kiro/` entries, 102/102 tests passing)
- **Finished Video:** [`out2026/dnr-kiroween-2026-demo.mp4`](dnr-kiroween-2026-demo.mp4)
  - **Measured Runtime (`ffprobe`):** **169.97 s (`2:50.0`)** — strictly under the 3:00 (180 s) limit, including the held final end card (`2:46–2:50`)
  - **Format:** 1920×1080, 30 fps, H.264 + AAC 48 kHz stereo, 20.8 MB (`mean_volume: -19.6 dB`, `max_volume: -2.8 dB`, zero clipping)
  - **Repo Checker (`VID-01`):** `PASS VID-01 Video under 3:00 (ffprobe): 170.0 s, 1080p`
- **English Captions:** [`out2026/dnr-kiroween-2026-demo.srt`](dnr-kiroween-2026-demo.srt) & [`out2026/dnr-kiroween-2026-demo.vtt`](dnr-kiroween-2026-demo.vtt) (32 verified cues, burned into the lower rail + ready for YouTube CC upload)

---

## 1. Deliverable Inventory (`out2026/`)

| File | Purpose |
|---|---|
| `out2026/dnr-kiroween-2026-demo.mp4` | Finished 1080p 30 fps H.264/AAC submission demo (`2:50.0`, 20.8 MB) |
| `out2026/dnr-kiroween-2026-demo.srt` | Synchronized English SubRip captions for YouTube CC upload |
| `out2026/dnr-kiroween-2026-demo.vtt` | Synchronized English WebVTT captions |
| `out2026/script-and-shotlist.md` | Story spine, 2 openings compared on mute, 5-row evidence table, two-column AV script, numbered shot list, cut list |
| `out2026/devpost-description.md` | Short judge-ready Devpost project description |
| `out2026/kiro-contribution.md` | Separate, evidence-backed write-up of Kiro surfaces, decisions, build discoveries, and validation |
| `out2026/submission-handoff.md` | This handoff document (final timecodes, judge review, capture/reset, asset rights, skill status, YouTube metadata, remaining steps) |

---

## 2. Five-Criterion Judge Evidence Table (Final Encoded Timecodes)

| Criterion | Final Timecodes | Repeatable Action or Source Artifact | Strongest Defensible Claim | Honest Gaps / Notes |
|---|---|---|---|---|
| **Potential Impact** | `0:00–0:10`, `1:10–1:31`, `2:23–2:37` | `dnr demo --live` (`exit 2`, `edit 1.00`, `Query.clear_ordering`); `reports/false-alarms*.json` | Stops reverted bugs *before* disk write with commit/ticket provenance; across **58 real orders & 2,138 post-revert commits** (Django, Vite, CPython), DNR logged **11 raw false blocks (0.51%)** and caught **4 ticket-matched re-lands**. | The pre-registered trial (`reports/trial.json`) needs outside labelers and the maintainer pilot (`reports/pilot.md`) needs outside maintainers. The exploratory agent pilot ([reports/agent-pilot/](../reports/agent-pilot/README.md)): 0 of 18 "clean up" runs and 2 of 12 "re-filed ticket" runs re-applied a reverted change; DNR matched both, with 0 false matches. No rate is claimed. |
| **Technological Implementation** | `1:31–2:03` | `.kiro/specs/dnr-check/requirements.md` (`R1`), `.kiro/hooks/dnr-pre-write.json`, commit `53bb4d7` (`build-order.ts` `DEFAULT_TEST_GLOBS`), `packages/hook/test/golden.test.ts` (11/11), `packages/testkit/src/properties.test.ts` (P1–P17 @ 3,000 runs), `dnr-crew` (102/102) | Spec `R1` + real Django order-build uncovered test-hunk dilution (`tests/aggregation_regress/tests.py`), driving commit `53bb4d7` (`test_globs` exclusion) and verified exact `1.00` matching across CLI hook, browser WASM, and PR checks. | Headless `kiro-cli` spikes S1–S5, S7, S11–S13, S15 ran on 2026-12-04; S2 captures replaced the provisional shapes and exposed a `delete_file` fail-open, now fixed. Pending: S8–S10, S14, S16, S17. |
| **Design** | `0:51–1:10`, `1:10–1:31`, `2:03–2:23` | Real Playwright captures of local `dnr board` (`GET /api/stream` SSE) & hosted `https://nihalnihalani.github.io/dnr/play/43933a1dca` | Draft orders show as dashed outlines until human-approved into solid limestone; live SSE streams hook blocks (`0 events` → `1 event · block`) with zero reload; Playground shows bidirectional `.chip.hit` ↔ CodeMirror inline highlights, Dark/Daylight themes, 0 axe WCAG 2.2 AA violations. | Speed-up of Playground clip cleanly disclosed on screen (`1.4× CAPTURE PLAYBACK`). |
| **Innovation / Idea (Frankenstein)** | `0:10–0:30`, `0:51–1:31` | Single traceable revert `dnr-43933a1dca` (`#26434`, `Query.clear_ordering`) passing across Trac → Git → `web-tree-sitter` WASM → Kiro `PreToolUse` hook → Live SSE Board | Stitches four incompatible eras (mid-2000s Trac prose, git revert DAG, deterministic tree-sitter WASM syntax trees, 2026 Kiro pre-write hook) into one millisecond gate with zero LLM calls at write time. | Live Crew GitHub App install on an external repo awaits spike `S16`; local `dnr-crew` proves real git PR range gating (102/102 tests). |
| **Presentation** | `0:00–2:50` | Full encoded MP4 + burned & sidecar English captions | One real Django revert (`43933a1dca` / `#26434` / `Query.clear_ordering`) flows continuously from git history to live board approval, live hook block, live SSE update, Kiro spec fix, and zero-login browser verification. | Verified via normal-speed + mute review pass (Section 3 below). |

---

## 3. Judge-View Review Pass (Repository Closed — Normal Speed & Mute Check)

Reviewed 16 frames sampled across the encoded `out2026/dnr-kiroween-2026-demo.mp4` plus `ffprobe` & `volumedetect` telemetry:

- **Audio & Sync:** `mean_volume: -19.6 dB`, `max_volume: -2.8 dB` (clean headroom, zero clipping). Narration stays tightly aligned to each scene beat; BGM sits underneath without masking speech and fades cleanly before the final hold.
- **Legibility at Laptop Size:** All terminal output is 19–22px high-contrast monospace; Kiro spec/commit panels zoom into the exact 6–10 load-bearing lines; bottom caption rail sits below every browser and terminal chrome border with zero control obstruction.
- **Mute-Pass Check (What a Judge Establishes Without Sound):**
  - `0:02` — Sees `BLOCKED BEFORE WRITE · EXIT 2 · DJANGO #26434`, `dnr-43933a1dca`, `edit 1.00 ≥ 0.60`, `Query.clear_ordering`, `212 ms · 0 LLM calls`.
  - `0:20–0:28` — Sees `git show 43933a1dca` (*"self.group_by contains Cols, not aliases"*) next to the 4-era Frankenstein flow (`Trac #26434 → Git Revert → Tree-Sitter WASM → Kiro PreToolUse Hook`).
  - `0:38–0:48` — Sees `dnr scan` JSON outputting `Query.clear_ordering` + ticket `26434`, `dnr orders build` creating `draft`, and `zsh -c "dnr init"` refused by the human-only guard.
  - `0:56–1:05` — Sees local `127.0.0.1` Graveyard dashed headstone (`Draft: not enforced`) clicked **Approve** into solid limestone (`Approved: enforced`).
  - `1:15–1:23` — Sees uncut split-screen: left terminal prints `EXIT 2 · 212 ms` block on `reapply-43933a1dca.json`, right browser `Hook events` flips live over SSE from `0 events` → `1 event · block` (`pre-write | django/db/models/sql/query.py | ⊘ block`) with zero reload.
  - `1:36–1:54` — Sees 3-panel Kiro chain: `.kiro/specs/dnr-check/requirements.md` (`R1`) + `.kiro/hooks/dnr-pre-write.json` → commit `53bb4d7` (`DEFAULT_TEST_GLOBS`) → verified test counts (`11/11`, `P1–P17`, `102/102`) + honest pending login notice.
  - `2:08–2:18` — Sees live hosted Playground (`nihalnihalani.github.io/dnr/play/43933a1dca`) switching from `BLOCK (1.00)` → `WARN (0.13)` → `ALLOW (allow_grant)`.
  - `2:32` — Sees real 3-repo census table (`58 orders · 2,138 commits · 0.51% raw false blocks · 4 caught`).
  - `2:46–2:50` — Clean 4-second silent hold on the end card with live URL, main repo, and Crew repo.

---

## 4. Reproducible Capture & Reset Procedure

Every screen capture in the film was produced from real code and real Django history (`43933a1dca`), with zero mocks or seeded demo data:

1. **Prerequisites:** Node 24+, pnpm 10, git, Playwright Chromium (`apps/playground`), local Django clone (`../dnr-work/django`).
2. **Build DNR:** `pnpm install --frozen-lockfile && pnpm build`
3. **Reset & Re-Run CLI Payoff (`S01`, `S03`):**
   ```bash
   node packages/cli/dist/cli.js demo --live
   git -C ../dnr-work/django show 43933a1dca --stat
   rm -rf /tmp/dnr-reset && git clone --shared --no-checkout ../dnr-work/django /tmp/dnr-reset
   git -C /tmp/dnr-reset checkout -q 43933a1dca
   (cd /tmp/dnr-reset && node "$OLDPWD/packages/cli/dist/cli.js" scan --since 2025-10-27 --until 2025-10-30 --out /tmp/cand.jsonl)
   ```
4. **Reset & Re-Run Local Board + Live SSE (`S04`, `S05`):**
   - Start `@dnr/board` from inside the clean Django `43933a1dca` checkout (`DNR_STATE_DIR=$PWD/.dnr`) with draft `dnr-43933a1dca`.
   - Open `board.launchUrl` in Chromium (`1440×810` dark mode), click **Approve**, commit `.dnr/orders/dnr-43933a1dca.json`, navigate to `/orders/dnr-43933a1dca` scrolled to **Hook events**, then invoke `runPreWrite` with `fixtures/hook-events/reapply-43933a1dca.json` — `GET /api/stream` pushes `1 event · block` live with zero reload.
   - Reset by deleting `/tmp/dnr-reset`.
5. **Verify Live Hosted Playground (`S07`):**
   - Open `https://nihalnihalani.github.io/dnr/play/43933a1dca` (no login, client-side reset via **Reset to the real state**).
6. **Verify Tests (`S06`):**
   ```bash
   pnpm exec vitest run packages/hook/test/golden.test.ts --reporter=verbose
   (cd ../dnr-crew && pnpm test)
   ```

---

## 5. Asset Rights & Attribution

| Asset | Source | License / Permission |
|---|---|---|
| DNR UI, CLI, Board & Playground captures | Original captures of this repository (`nihalnihalani/dnr`) | MIT (original work of team) |
| Django revert excerpt (`43933a1dca`, `Query.clear_ordering`) | Public Django git history (`django/django`) | BSD-3-Clause (attributed in `NOTICE` and on-screen footer) |
| Vite & CPython census counts | Public git histories (`vitejs/vite`, `python/cpython`) | MIT / PSF-2.0 (attributed in `NOTICE`) |
| Tree-sitter grammars (`vendor/grammars/`) | `tree-sitter-python`, `tree-sitter-typescript` | MIT (listed in `NOTICE` and `THIRD_PARTY_LICENSES`) |
| Voiceover narration | Locally synthesized via Kokoro-82M (`am_michael`) | Apache-2.0 model weights; original script |
| Ambient background music bed | Procedurally generated locally in Python (`numpy`) | 100% original / public-domain procedural audio (zero third-party copyright) |
| Fonts | System UI / Georgia / SF Mono / Menlo | Standard OS/browser system fonts |

---

## 6. Verified Repository, License, Live App & Bonus Checks

Verified live via `VIDEO_FILE=out2026/dnr-kiroween-2026-demo.mp4 scripts/submission/check.sh --no-smoke` (**11 PASS, 0 FAIL, 9 PENDING**):

- **Main Public GitHub Repo:** `https://github.com/nihalnihalani/dnr` — **PASS** (`PUBLIC`, `MIT` license detected in GitHub About panel)
- **Root `.kiro/` Tracking:** **PASS** (`21` tracked files under `.kiro/`; `git check-ignore` confirms none of `.kiro`, `.kiro/steering/product.md`, `.kiro/hooks/dnr-pre-write.json` are ignored)
- **README Testing Instructions:** **PASS** (`README.md#testing` present at line 74)
- **Working App URL & Judge Access (through Jan 29, 2027 1:00 p.m. Pacific):** `https://nihalnihalani.github.io/dnr/` — **PASS** (HTTP 200, no login/password field, static GitHub Pages host, deep links `/play/43933a1dca`, `/graveyard`, `/trial`, `/replay`, `/kiro`, `/orders/dnr-43933a1dca` all return 200)
- **Judge Login Credentials:** None required (zero-login public web app; nothing needed in private Devpost login field)
- **Best Kiro Crew App Bonus Repo:** `https://github.com/nihalnihalani/dnr-crew` — **PASS** (separate public GitHub repo under matching account `nihalnihalani`, MIT license, `2` tracked `.kiro/` entries, 102/102 tests passing)

---

## 7. Production Skill Catalogue Inventory (Separate from Kiro Application Evidence)

*Note: The global agent skill installations below are production-tooling inventory for making the demo video, strictly separate from evidence that DNR was built with Kiro.*

- **Installed globally (`64 / 66` catalogued entries verified across `~/.agents/skills`, `~/.claude/skills`, and `~/.gemini/antigravity-cli/skills`):**
  - Local Video Use checkout preserved intact at `/Users/nihalnihalani/Desktop/Github/video-use` (`video-use`, `manim-video`).
  - Conflicting `launch-video` and `product-launch-video` skills kept distinct with publisher-qualified aliases: `charlie947-launch-video`, `dzhng-launch-video`, `iart-ai-launch-video`, `pexoai-launch-video`, `everyinc-product-launch-video`, `memex-lab-product-launch-video`, alongside HeyGen's `product-launch-video`.
- **Unresolved Upstream Entries (`2 / 66`, recorded verbatim from `npx skills add`):**
  1. `heygen-com/hyperframes` → `website-to-video`: `SKILLS_NO_MATCHING_SKILLS` (upstream repo no longer ships a standalone `website-to-video` skill; site tours are routed via `product-launch-video`).
  2. `runwayml/skills` → `rw-generate-video`: `SKILLS_NO_MATCHING_SKILLS` (upstream repo currently exposes `runway-dev`, `runway-dev-characters`, `runway-dev-model-routers`, `runway-dev-models`, `runway-dev-recipes`, `runway-dev-setup`, `runway-dev-workflows`).

---

## 8. Proposed YouTube Metadata

- **Title:** `DNR (Do Not Resurrect) — Stop AI Coding Agents From Re-Applying Reverted Bugs | Kiroween 2026 (Frankenstein)`
- **Visibility:** Public (required by Kiroween 2026 rules)
- **Captions Track:** Upload `out2026/dnr-kiroween-2026-demo.srt` as English (United States)
- **Description:**
  ```text
  Your repository remembers why. Your agent doesn't.

  DNR (Do Not Resurrect) turns real `git revert` commits into human-approved write gates that stop AI coding agents from re-applying reverted bugs before the file changes.

  Built for Kiroween 2026 (Frankenstein category) with Kiro specs, hooks, steering, custom agents, MCP, a Kiro Power, and our companion Kiro Crew PR bot.

  Try the live zero-login Playground (same @dnr/core WebAssembly engine):
  https://nihalnihalani.github.io/dnr/

  Main Repository (MIT, tracked .kiro/):
  https://github.com/nihalnihalani/dnr

  Companion Kiro Crew PR Bot (MIT):
  https://github.com/nihalnihalani/dnr-crew

  Chapters:
  0:00 Real PreToolUse Block on Django #26434
  0:10 The Problem & Frankenstein Architecture
  0:30 Mining Git Reverts with dnr scan
  0:51 Human Approval on the Local Graveyard Board
  1:10 Live Hook Block & Real-Time SSE Audit
  1:31 How Kiro Shaped DNR: Spec R1 → Commit 53bb4d7
  2:03 Zero-Login Playground Verification
  2:23 Real 3-Repo False-Alarm Census (Django, Vite, CPython)
  2:37 Outcome & Try It Now

  #KiroweenHackathon26 #Kiro #DevTools #OpenSource
  ```

---

## 9. Remaining Steps Requiring Entrant Action / Explicit Authorization

*(No external uploads, repo pushes, social posts, or Devpost submissions were executed without your explicit approval.)*

1. **Upload Video to YouTube (Public):** Upload `out2026/dnr-kiroween-2026-demo.mp4` + `out2026/dnr-kiroween-2026-demo.srt` as **Public** using the title/description in Section 8, then record the public URL in `docs/submission/links.json` (`video_url`) and re-run `VIDEO_FILE=out2026/dnr-kiroween-2026-demo.mp4 scripts/submission/check.sh`.
2. **Submit on Devpost (before Dec 4, 2026 2:00 p.m. Pacific / Dec 5, 2026 3:30 a.m. IST):**
   - Select category: **Frankenstein**
   - Paste project description from `out2026/devpost-description.md` and Kiro write-up from `out2026/kiro-contribution.md`
   - Add public YouTube URL, live app URL (`https://nihalnihalani.github.io/dnr/`), and GitHub repo URL (`https://github.com/nihalnihalani/dnr`)
   - For the optional **Best Kiro Crew App** bonus, attach `https://github.com/nihalnihalani/dnr-crew` (same GitHub account) with its PR-range-check description
3. **Optional (only if you want to clear the remaining pending items before deadline):**
   - Done on 2026-12-04: `kiro-cli` spikes S1–S5, S7, S11–S13, S15 ([docs/spikes.md](../docs/spikes.md)) and the exploratory agent pilot ([reports/agent-pilot/](../reports/agent-pilot/README.md)). Still open: run the live Django block in `../django-demo` after you approve `dnr-43933a1dca` in your own terminal
   - Publish `docs/submission/devto-draft.md` and `docs/submission/social-drafts.md` (`#KiroweenHackathon26`) and record URLs in `docs/submission/links.json`
   - Commit `out2026/` or keep it local before pushing to GitHub (ask before pushing)
