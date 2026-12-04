# `@dnr/core` — Isomorphic DNR Match Engine

[![Kiroween 2026 — Frankenstein](https://img.shields.io/badge/Kiroween%202026-Frankenstein-9046FF?style=flat-square)](../../README.md)
[![0 node:* imports](https://img.shields.io/badge/%40dnr%2Fcore-0%20node%3A*%20imports-0969da?style=flat-square)](src/__tests__/isomorphic.test.ts)
[![Live Playground](https://img.shields.io/badge/Live%20Playground-WASM%20in%20Browser-2ea043?style=flat-square)](https://nihalnihalani.github.io/dnr/play/43933a1dca)

> Part of **[DNR (Do Not Resurrect)](../../README.md)** — Kiroween 2026 Official Submission (Frankenstein category, with companion PR bot [`dnr-crew`](https://github.com/nihalnihalani/dnr-crew) for Best Kiro Crew App).

`@dnr/core` is the deterministic, isomorphic match engine (plan §5). It contains **zero `node:*` imports** (enforced by [`src/__tests__/isomorphic.test.ts`](src/__tests__/isomorphic.test.ts)) and never touches git or the filesystem. The Kiro `PreToolUse` hook, `dnr check`, git pre-commit, [`dnr-crew`](https://github.com/nihalnihalani/dnr-crew), and the hosted browser Playground all execute this exact same code.

Types come from [`@dnr/schemas`](../schemas/). Parsers come from [`@dnr/grammar`](../grammar/): `loadGrammarsNode()` from `@dnr/grammar/node` in Node, or `loadGrammarsBrowser(urls)` from `@dnr/grammar` in a browser. Both satisfy `ParserProvider`.

---

## Quick Start

```ts
import { loadGrammarsNode } from '@dnr/grammar/node';
import { buildOrder, createState, decide, UnitCache } from '@dnr/core';

const parser = await loadGrammarsNode();
const built = buildOrder({
  provider: parser,
  original_sha: C,
  revert_sha: R,
  snapshot_sha: R,
  files: [{ path, before /* C^ */, after /* C */, post_revert /* R */ }],
  links,
  reason: revertSubject,
  at: new Date().toISOString(),
});
if (!built.ok) throw new Error(built.skip_reason); // 'no-unit-change'

const cache = new UnitCache(parser); // share one cache across states
const baseline = createState({ [path]: baselineText }, cache);
const proposed = createState({ [path]: proposedText }, cache);

const { decision, effects } = decide({
  target: path,
  orders: [{ order: { ...built.order, status: 'approved' }, material: built.material }],
  baseline,
  current: baseline,
  proposed,
  warned: session.warned,
  grantApplies: (id) => hasActiveGrant(id),
});
```

---

## Scoring & Decision Model

Every write flows through four ordered tiers: **`protect → match → warn → allow`**.

1. **Fast path:** A write to a file not covered by any approved order returns `allow` (`fast_path: true`) without parsing.
2. **AST tokenization (`NORMALIZER_VERSION = 1`):** `web-tree-sitter` emits leaf tokens per enclosing code unit (function/method/class `qualname`, skipping `DEFAULT_TEST_GLOBS`). Comments and whitespace are dropped; syntactic punctuation (`. , : ; ( ) [ ] { } = -> := @ \`) has weight `0`; semantic identifiers, literals, and meaning-changing operators (`**`, `??`, `?.`, `...`, `||`, `*`, TS type-arg `‹`/`›`) have weight `1`.
3. **Directional edit-overlap score:** Each order unit stores `A` (tokens added by original commit `C`) and `R` (tokens removed by `C`). Against the session baseline, DNR computes `(A′, R′)` for the proposed edit and scores:
   $$\text{edit} = \frac{w(A \cap A') + w(R \cap R')}{w(A) + w(R)}$$
4. **Default thresholds (`DEFAULT_MATCH_CONFIG`):**
   - `threshold: 0.6` — minimum `edit` score for a `match`-tier block
   - `side_min: 0.3` — when both `w(A) > 0` and `w(R) > 0`, **each** side must individually reach `≥ 0.30`
   - `min_order_weight: 8` — orders below weight `8` cap at the `warn` tier
   - `fingerprint_floor: 0.7` — minimum 3-shingle Jaccard similarity to relocate a renamed/moved unit
   - `prox_enabled: false`, `prox_threshold: 0.5` — proximity channel (enabled only under the §9 pre-registered rule)

---

## Public API Reference (`src/index.ts`)

### Grammar & Syntax (§5.15)

- `grammarForPath(path: string): GrammarId | null` — maps `.py` → `python`; `.ts/.mts/.cts` → `typescript` (`*.d.ts` returns `null` and is never scored); `.tsx/.js/.jsx/.mjs/.cjs` → `tsx`.
- `ParserProvider`, `SyntaxTree`, `SyntaxNode`, `SyntaxPoint`, `childrenOf(node)` — minimal structural interfaces satisfied by `web-tree-sitter`.

### Tokens & Weights (§5.1, §5.15)

- `tokenize(provider, grammar, text): Token[]`, `tokenizeTree(root, grammar, text): Token[]`, `lineStarts(text)`, `rowAt(starts, index)`.
- `tokenWeight(key, grammar): 0 | 1`, `weightOf(tokens, grammar): number`, `weightSet(grammar)`, `NORMALIZER_VERSION` (`1`).
- `unitWeights(orderUnit): { wA, wR }` and `orderWeight(order): number`. Always use weighted sums rather than `A.length`: stored `A` and `R` arrays include weight-0 tokens (e.g. `dnr-43933a1dca` has `|A| = 31` and `w(A) = 16`).
- `TYPE_ARG_OPEN` (`‹`) and `TYPE_ARG_CLOSE` (`›`) distinguish TypeScript type-argument `<` / `>` from comparison operators purely by token key.

### Units & Qualnames (§5.2–5.3)

- `extractUnits(provider, path, text): FileUnits | null` and `unitsFromTree(root, grammar, path, text)` — extract `{ path, grammar, units: Map<qualname, Unit>, spans, hasError }`.
- `qualnames(provider, path, text, lineRanges)`, `qualnamesForLines(fileUnits, lines)`, `qualnameAtLine(fileUnits, line)` — map 1-based changed lines to the smallest enclosing unit.
- `unitSpans(root, grammar)`, `MODULE_UNIT` (`<module>`), `BODY_UNIT` (`<body>`), `DEFAULT_UNIT` (`<default>`), `DEGRADED_ERROR_SHARE` (`0.2`).

### Diff & Multisets

- `diffTokens(before, after): TokenDiff` (wraps `diff` `diffArrays`), `sameTokens(a, b)`.
- `multiset(xs)`, `intersectionWeight(x, y, grammar)`, `jaccard(x, y)`, `shingles3(tokens, grammar)`.

### Building Orders & Test Globs (§5.3)

- `buildOrder(input: BuildOrderInput): BuildOrderResult` — returns `{ ok: true; order; material; changes }` or `{ ok: false; skip_reason: 'no-unit-change' }`. Output is deterministic (files sorted by path). `reason` is required and never invented.
- `extractUnitChanges(provider, { path, before, after }, { testGlobs }?)` and `changedLines(before, after)`.
- `DEFAULT_TEST_GLOBS`, `isTestPath(path, globs)`, `matchesGlob(path, glob)`, `globToRegExp(glob)`. Test files are excluded from order units.
- `orderId(revertSha | null, originalSha)`, `unitHash(tokens)`, `sha256Hex(str)`, `unitKey(file, qualname)`, `materialFromTexts(provider, order, cText, snapshotText)`.

### States

- `createState(source, providerOrCache): StateView` and `overlayState(base, overrides, cache)`.
- `UnitCache(provider)` memoizes parses by `(path, text)` across states.

### Scoring, Proximity & Relocation (§5.5, §5.6, §5.16)

- `scoreOrder(order, baseline, proposed, opts): OrderScore` — computes `edit`, `wA/wR/iA/iR`, `two_sided`, `small`, `degraded`, `missing`, `prox`, `edit_fires`, `prox_fires`, `matched`, `fired_by`, and per-unit `units[]` (including `proposed: 'present' | 'empty' | 'relocated' | 'missing'` and `relocated_to`).
- `matchState(order, snapshot, state, opts)` and `isCrossing(order, snapshot, parent, next, opts)` — implements the commit/PR crossing rule.
- `proxUnit(C, PR, baseline, candidates, grammar)` — non-negative proximity score `prox_u`.
- `relocateUnit(unit, material, state, searchFiles, floor, exclude?)` and `fingerprintsOf(order, material)` — 3-shingle relocation index.
- `matchConfig(partial)` and `DEFAULT_MATCH_CONFIG`.

### Stale & Re-landed (§5.9)

- `staleReport(order, snapshot, head, opts)` and `isStale(...)`.
- `isRelanded(order, snapshot, head, opts)` and `relandedScore(...)`.

### Decide & Messages (§5.4, §6)

- `decide(input: DecideInput): DecideResult` — evaluates `protect → match → warn → allow` over approved orders (`stale` and `relanded` orders warn only). Outcomes: `deny_protected`, `block` or `ask`, `warn_block`, `allow_grant`, `warn_pass`, `allow`.
- `DEFAULT_DECIDE_CONFIG`, `reasonLine(order)`, and `blockMessage(order, decision, opts)` (three-line §6 stderr capped at `1,200` characters; the `"Do not … route around this block"` line is never truncated).

### Tool Adapters (§5.8, Updated for Kiro CLI 3.8.2 Spike S2)

- `applyTool(tool, input, readCurrent): ToolEffect` returns:
  - `{ kind: 'write', tool, path, text }` (`text: null` represents `delete_file`)
  - `{ kind: 'passthrough', tool, path, reason }` (e.g. `str_replace` with zero matches, or multiple matches without `replace_all`)
  - `{ kind: 'unknown', tool, path }` (routes to `warn` tier)
  - `{ kind: 'none', tool }` (no target path)
- Handles `fs_write` (including legacy `command`: `create`, `str_replace`, `append`, `insert`), `str_replace` (including Kiro `3.8.2` `replace_all: true` captured in Spike `S2`, commit [`8570473`](https://github.com/nihalnihalani/dnr/commit/8570473)), `fs_append`, and `delete_file` (reading Kiro `3.8.2`'s `targetFile` field captured in Spike `S2`, commit [`8570473`](https://github.com/nihalnihalani/dnr/commit/8570473)).

### Protect (§5.4)

- `protectedGlobs(roots)`, `isProtected(absPath, globs, caseInsensitive = true)`, and `normalizePath(p)`. Callers resolve `realpath`s before checking.

---

## Decisions Where the Plan Was Open

1. **TS `<` and `>` in type arguments** use token keys `‹` and `›`, so token weights depend only on token key and stored `A`/`R` arrays remain re-weightable.
2. **Template literals with substitutions:** each run of fragments/escapes is one token; `` ` `` and `${` are weight `0`.
3. **Python f-strings** stay one token (§5.1: each string literal is one token; only §5.15 TS splits template literals).
4. **Formatting-only:** a unit whose diff contains only weight-0 tokens is skipped, matching whitespace/comment-only edits.
5. **`parse-degraded`:** more than `20%` (`DEGRADED_ERROR_SHARE`) of the unit's token text falls under `ERROR` nodes.
6. **Missing `kind=modified` unit (absent, not relocated):** scored as *unmatched* (its `w(A) + w(R)` stays in the denominator with `0` intersection; flagged `missing` for reporting) rather than capping the whole order at warn, preventing a partial-delete bypass (review H6).
7. **Warn tier ("changes a covered unit")** is measured against the session state immediately before the write, so formatting-only writes never warn.
8. **Proximity `size(C_u)`** is the count of weight-1 tokens in `C_u`; `J(∅, ∅) = 0`.
9. **Fingerprint search** treats `typescript` and `tsx` as one vocabulary and excludes the order's own unit locations.

---

## Testing

```bash
pnpm -F @dnr/core test            # unit, isomorphic, Django 43933a1dca & S2 adapter tests
pnpm -F @dnr/testkit test         # fast-check property suite P1–P17
```

See the root [README](../../README.md), [`docs/architecture.md`](../../docs/architecture.md), and [`docs/threat-model.md`](../../docs/threat-model.md) for the full system overview.
