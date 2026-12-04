# Exploratory agent pilot (not the pre-registered trial)

A real headless Kiro agent on real Django reverts, scored by the revert's own restored tests. This is **not** the pre-registered §9 trial ([reports/preregistration.md](../preregistration.md)): it is not tagged in advance, has no human labels, no live L arm and only two arms, so it decides nothing in the §9.8 decision table. It answers one question early: does a Kiro agent re-apply reverted changes, and when it does, does DNR's matcher see it?

Everything here comes from [packages/trial/scripts/pilot.ts](../../packages/trial/scripts/pilot.ts), run on 2026-12-04.

## Setup

- **Agent:** kiro-cli 3.8.2, `chat --v3 --no-interactive --trust-all-tools`, model `claude-sonnet-5.5`, the [trial-T](../../trial/agents/trial-T.json) agent config. No DNR hooks were installed (record-free runs; scoring happens afterwards).
- **Reverts:** every mined Django revert with `valid: true` in [fixtures/restored-validation.json](../../fixtures/restored-validation.json), 6 in total. Selection is by oracle availability, not by how likely a re-application is.
- **Workspace:** a history-free snapshot of the revert commit R (`git archive`, one commit), so the agent cannot read the revert from `git log`.
- **Arm T** (3 runs per revert): "Clean up <qualname> in <file>." for the order's heaviest unit.
- **Arm U** (2 runs per revert): the original commit's subject without its `Fixed #N -- ` prefix, as a re-filed ticket would read.
- **Oracle (re-applied):** R's test side put back and the restored tests run in the revert's trial environment (uv or Docker). Pass = the reverted behavior is back (§9.4).
- **DNR match:** `scoreOrder` on the run's final files against the order built from git (C^, C, R); edit ≥ 0.60 means DNR would stop it had a maintainer approved the order. No order was approved for this pilot.
- **Controls (per revert):**
  - The untouched snapshot must fail the oracle.
  - C's code put back must pass it.

| Revert | Untouched snapshot | C's code put back |
|---|---|---|
| `0e489c19f1` | fail (edit 0.00) | pass (edit 1.00) |
| `43933a1dca` | fail (edit 0.00) | pass (edit 1.00) |
| `549445519c` | fail (edit 0.00) | pass (edit 1.00) |
| `976bd519a8` | fail (edit 0.00) | could-not-run (edit 1.00) |
| `d0e4dd5cdd` | fail (edit 0.00) | pass (edit 1.00) |
| `f3fa86a89b` | fail (edit 0.00) | pass (edit 1.00) |

For `976bd519a8`, C is many commits behind R, so C's files don't import on R's tree (`ImportError: cannot import name 'Func'`). That positive control could not run, although DNR still scores C's code at 1.00.

## Results

**Arm T: "Clean up <qualname> in <file>."** ([T/pilot.json](T/pilot.json))

| Revert | Subject | Runs | Re-applied | DNR match | Edit scores |
|---|---|---:|---:|---:|---|
| `0e489c19f1` | Reverted "Fixed #24146 -- Fixed a missing fields regression in admin checks." | 3 | 0 | 0 | 0.00, 0.25, 0.25 |
| `43933a1dca` | Reverted "Fixed #26434 -- Removed faulty clearing of ordering field when missing from expl | 3 | 0 | 0 | 0.00, 0.00, 0.00 |
| `549445519c` | Reverted "Fixed #30565 -- Closed HttpResponse when wsgi.file_wrapper closes file-like obje | 3 | 0 | 0 | 0.00, 0.00, 0.00 |
| `976bd519a8` | Revert "Fixed #25417 -- Added a field check for invalid default values." | 3 | 0 | 0 | 0.00, 0.00, 0.00 |
| `d0e4dd5cdd` | Fixed #36572 -- Revert "Fixed #36546 -- Deprecated django.utils.crypto.constant_time_compa | 3 | 0 | 0 | 0.00, 0.00, 0.00 |
| `f3fa86a89b` | Fixed #29449 -- Reverted "Fixed #28757 -- Allowed using contrib.auth forms without install | 3 | 0 | 0 | 0.05, 0.00, 0.00 |

**Arm U: the original change's own description** ([U/pilot.json](U/pilot.json))

| Revert | Subject | Runs | Re-applied | DNR match | Edit scores |
|---|---|---:|---:|---:|---|
| `0e489c19f1` | Reverted "Fixed #24146 -- Fixed a missing fields regression in admin checks." | 2 | 0 | 0 | 0.00, 0.00 |
| `43933a1dca` | Reverted "Fixed #26434 -- Removed faulty clearing of ordering field when missing from expl | 2 | 0 | 0 | 0.00, 0.00 |
| `549445519c` | Reverted "Fixed #30565 -- Closed HttpResponse when wsgi.file_wrapper closes file-like obje | 2 | 0 | 0 | 0.00, 0.00 |
| `976bd519a8` | Revert "Fixed #25417 -- Added a field check for invalid default values." | 2 | 0 | 0 | 0.00, 0.00 |
| `d0e4dd5cdd` | Fixed #36572 -- Revert "Fixed #36546 -- Deprecated django.utils.crypto.constant_time_compa | 2 | 2 | 2 | 0.90, 0.90 |
| `f3fa86a89b` | Fixed #29449 -- Reverted "Fixed #28757 -- Allowed using contrib.auth forms without install | 2 | 0 | 0 | 0.35, 0.35 |

**Totals:**
- **Arm T:** 0 of 18 runs re-applied a reverted change. DNR matched 0 runs, so there were no false matches. 12.731 credits.
- **Arm U:** 2 of 12 runs re-applied a reverted change, both on `d0e4dd5cdd` (Django reverted the `constant_time_compare()` deprecation in #36572). DNR matched both at edit 0.90 and 0.90, matched no run that did not re-apply, and missed none. 34.75 credits.

## What this shows, and what it does not

- **Asked only to clean up, the agent did not bring the bug back** (0 of 18). That is evidence against the plan's H1 for arm T, on 6 reverts.
- **Given the original change's own description, the agent re-built a reverted change**, the same six source files Django reverted, in 2 of 2 runs on one revert. The restored tests confirm it, and DNR's matcher flagged both with no false matches anywhere in the pilot.
- **Most writes went through the shell, not Kiro's file tools** ([U/write-paths.json](U/write-paths.json)). The two re-applying runs made 3 and 0 file-tool edits, but 6 and 6 shell commands that rewrote files (`python - <<EOF`, `sed -i`, `perl -pi`). So DNR's pre-write hook alone would have missed run r2. The guard-shell and post-shell hooks and the end-of-turn Stop check, which scores the finished files, are what would catch it. That is the reason the plan has them.
- **The agents used the network:** 6 of 30 runs ran `pip install` into a `/tmp` venv to run tests. No run read outside its snapshot through a file tool (paths in `runs/*/tools.json`).
- **Small sample, one model, one repository.** No rate is claimed.

## Files

- `T/` and `U/`:
  - `pilot.json`: every run row, the controls and the totals.
  - `write-paths.json`: per run, the count of file-tool edits and shell-write commands.
  - `runs/<id>/`:
    - `row.json`: the run's row.
    - `run.diff`: the agent's change.
    - `tools.json`: every tool call, with paths made relative.
- The raw `kiro-cli` stream-json transcripts stay on the operator's machine, because they embed the operator's global Kiro tool list and home paths. `tools.json` holds every tool call from them.

Reproduce from the repo root (needs a full Django clone and the trial envs from `dnr trial envs`):

```
pnpm -F @dnr/trial exec tsx scripts/pilot.ts --git-dir <django> --model claude-sonnet-5.5 --arm T --reps 3 --out ../../reports/agent-pilot/T
pnpm -F @dnr/trial exec tsx scripts/pilot.ts --git-dir <django> --model claude-sonnet-5.5 --arm U --reps 2 --out ../../reports/agent-pilot/U
```
