# `@dnr/store` — Atomic & Locked DNR Persistence

[![Kiroween 2026 — Frankenstein](https://img.shields.io/badge/Kiroween%202026-Frankenstein-9046FF?style=flat-square)](../../README.md)
[![Atomic Writes + O_EXCL Locks](https://img.shields.io/badge/Storage-Atomic%20%2B%20O__EXCL%20Locks-0969da?style=flat-square)](src/fsutil.ts)
[![Zod 4 Validated](https://img.shields.io/badge/Validation-Zod%204-3178c6?style=flat-square)](../schemas/)

> Part of **[DNR (Do Not Resurrect)](../../README.md)** — Kiroween 2026 Official Submission (Frankenstein category, with companion PR bot [`dnr-crew`](https://github.com/nihalnihalani/dnr-crew) for Best Kiro Crew App).

`@dnr/store` manages all filesystem state for DNR (plan §5.7, §7): committed orders, configuration, human-attested snapshots, session baselines, allow-once / `ask` grants, `events.jsonl`, and `hook.log`. Every write uses a sibling temp file + `rename`, every read-modify-write acquires an `O_CREAT | O_EXCL` (`0600`) lockfile, and every record is validated against [`@dnr/schemas`](../schemas/).

---

## Quick Start

```ts
import { openStore } from '@dnr/store';

const store = openStore(repoRoot); // honours DNR_STATE_DIR, DNR_ORDERS, DNR_CONFIG, DNR_RECORD_PATH
const { config } = await store.loadConfig(); // DNR_CONFIG → <repo>/.dnr/config.json → defaults (+ DNR_MODE, DNR_THRESHOLD)
const orders = await store.orders.list();
await store.orders.approve('dnr-43933a1dca', 'maintainer');
```

---

## On-Disk Layout (`DnrPaths`)

| Path | Committed? | Contents |
|---|---|---|
| `$DNR_ORDERS` (default `<repo>/.dnr/orders`) | Yes | `<id>.json`, one Zod-validated `Order` per file |
| `$DNR_CONFIG` (default `<repo>/.dnr/config.json`) | Yes | `DnrConfig` |
| `$DNR_STATE_DIR` (default `<repo>/.dnr`) | Ignored | All runtime state below |
| `attested.json` | Ignored | `AttestedRecord` (wave-3 N3 / audit P4): human-attested order statuses, canonical hashes, and full approved order copies |
| `sessions/<session_key>.json` | Ignored | `Session` (`baseline_tree`, `touched`, `warned`, `grants_used`, `orders_hash`, `forced_turns`) |
| `grants/<order_id>.<session_key>.json` | Ignored | `Grant`; `<order_id>.pending.json` until claimed by a session |
| `events.jsonl` | Ignored | `EventRecord` JSONL log (`record` mode writes to `$DNR_RECORD_PATH` when set) |
| `hook.log` | Ignored | One line per internal fail-open error (`error_open`) or debug note |
| `cache/orders-index.json` | Ignored | File → orders coverage index cache |
| `board.json` | Ignored | `{ port, origin, pid }` written by `dnr board` while running (read by `guard-shell` R7) |
| `candidates.json` | Ignored | `ScanCandidate[]` written by `dnr scan` |
| `drafts/` | Ignored | Cached `dnr draft` outputs |

---

## Public API Reference (`src/index.ts`)

### `openStore(repoRoot, opts?): Store` & `resolvePaths`

- `paths: DnrPaths` — `repoRoot`, `stateDir`, `ordersDir`, `configFile`, `configFromEnv`, `eventsFile`, `recordFile`, `hookLog`, `sessionsDir`, `grantsDir`, `cacheDir`, `draftsDir`, `boardFile`, `candidatesFile`, `attestedFile`.
- `orders: OrderStore`, `sessions: SessionStore`, `grants: GrantStore`.
- `loadConfig(): Promise<LoadedConfig>` — throws `ConfigError` on invalid JSON/schema or when `DNR_CONFIG` points to a missing file.
- `ordersHash(): string` — computes `computeOrdersHash` over `ordersDir`, `configFile`, and `<repo>/.kiro/hooks/dnr-*.json` (used by the Stop order-set check, §5.11).
- `appendEvent(record, { record? })`, `readEvents({ order?, hook? })`, `newEventId()`.
- `log(line)` / `hookLog(file, line)` — appends to `hook.log` and never throws.

Every order mutation through `store.orders` automatically:
1. Rewrites `attested.json` via `writeAttested(...)`, recording the human decision and full approved order payload; and
2. Calls `sessions.refreshOrdersHash(ordersHash())` so human-guarded CLI/board edits never trip the Stop order-set check while direct unguarded file edits still do.

### `OrderStore`

- `list(): Promise<Order[]>` and `load(): Promise<{ orders, invalid: InvalidOrderFile[] }>` (rejects malformed files and filename/`id` mismatches).
- `get(id)`, `require(id)` (throws `OrderNotFoundError`), `put(order)`, `remove(id)`, `update(id, fn)` (locked read-modify-write), `serializeOrder(order)`.
- Lifecycle transitions: `transition(id, to, by, at?, origin?)`, `approve(id, by, at?, origin?)`, `retire(id, by, at?)`, `unretire(id, by, at?)`, `editReason(id, reason, by, source?, at?)`.
- `checkTransition(from, to): HistoryAction | null`: `draft → approved` (`approved`), `draft | approved → retired` (`retired`), `retired → draft` (`unretired`; must be re-approved to enforce). Invalid transitions throw `TransitionError` (mapped to HTTP `409` by `dnr board`).
- `coverage(): Map<file, CoverageEntry[]>` — synchronous file → order index cached by file size and mtime.

*(Derived `stale`, `relanded`, and `violated` statuses plus `reapprove` snapshot rebasing require git and `@dnr/core`, so they live in [`@dnr/hook`](../hook/).)*

### Human-Attested Record (`src/attested.ts`)

- `orderHash(order): string` — canonical sorted-key SHA-256 hash of an `Order`.
- `readAttested(file): AttestedRecord | null` and `writeAttested(file, orders, by, at)` — persists every order's attested status and hash, and embeds the full `Order` for `approved` entries so an uncommitted approved order stays enforced even if a rogue script deletes or retires the working-copy file (wave-3 N3 / production audit P4).

### `SessionStore`

- `sessionKeyFor(session_id, cwd): SessionKey` — returns `sha256(session_id)`, or `cwd-<sha256(realpath(cwd))>` as fallback.
- `get(key)`, `put(session)`, `delete(key)`, `list()`, `with(key, fn)` (locked), `refreshOrdersHash(hash)`.
- `newSession({ key, baseline_tree, orders_hash, at })`, `sessionExpired(s, ttlMinutes)` (fallback sessions), `sessionIdle(s, ttlMinutes)` (`gc`), `sha256(text)`.

### `GrantStore`

- Constants: `DEFAULT_GRANT_TTL_MS` (`1 h`), `ASK_PENDING_TTL_MS` (`10 min`).
- `create({ order_id, kind: 'allow_once' | 'ask', session_key, granted_by, ttl_ms?, at?, origin? })` — `session_key: null` writes `<order_id>.pending.json`.
- `claimPending(sessionKey, now?)` — binds unexpired pending grants to the first active session that sees them.
- `list(orderId?)`, `get(orderId, sessionKey)`, `put(grant)`, `applying(session, now?)`, `rename(orderId, from, to)`.
- `grantApplies(grant, session, now?)` — returns `true` only when the grant belongs to `session`, is **not** an unconfirmed suspect grant (`origin.suspect && !origin.confirmed_at`), and is either unexpired or already used in this session (R9).
- `confirm(orderId, sessionKey, by, at?)` — marks suspect grants as explicitly confirmed by a human (`dnr allow --confirm` or the board's **Confirm** button, wave-3 N5).
- `recordUse(orderId, sessionKey, use, blobs)` and `commitGrant(orderId, stagedBlobs)` — records file SHA-256 blobs on grant use so pre-commit honors the exact human-approved re-land (rejecting unconfirmed suspect grants).
- `gc(now?)` — deletes expired, unused grants.

### Atomic I/O, Locking & Clock

- `writeFileAtomic(path, data)` (`wx` sibling temp file + atomic `rename`), `writeJsonAtomic(path, value)`, `readJsonOrNull(path)`.
- `withLock(path, fn, { timeoutMs = 3000, staleMs = 10000, failOnTimeout = false })` and `LockTimeoutError`.
- `nowMs(env?)`, `nowIso(env?)` (honour `DNR_NOW` ISO timestamp or epoch ms for deterministic tests), and `parseTtl(spec)` (`90s`, `30m`, `1h`, `2d`, or bare seconds).

---

## Security Invariants

- **Locks cannot force a fail-open DoS (wave-2 C1):** `withLock` creates `<file>.lock` with `O_CREAT | O_EXCL` (`0600`), breaks locks older than `staleMs` (`10 s`) or whose PID is dead (`ESRCH`), and breaks locks held past `timeoutMs` (`3 s`) unless `failOnTimeout: true` is explicitly requested.
- **Uncommitted approved orders cannot be silently deleted (wave-3 N3 / audit P4):** `attested.json` stores the full approved `Order` JSON alongside its canonical SHA-256, feeding [`@dnr/hook`](../hook/)'s fail-closed enforcement union.
- **Suspect grants stay inert until human confirmation (wave-3 N5):** Both `grantApplies()` and `commitGrant()` reject any grant where `origin.suspect === true` and `origin.confirmed_at` is absent.

---

## Testing

```bash
pnpm -F @dnr/store test
```

See the root [README](../../README.md) and [`docs/threat-model.md`](../../docs/threat-model.md) for the complete security model.
