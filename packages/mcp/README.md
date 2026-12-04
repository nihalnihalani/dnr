# `@dnr/mcp` — Read-Only DNR MCP Server

[![Kiroween 2026 — Frankenstein](https://img.shields.io/badge/Kiroween%202026-Frankenstein-9046FF?style=flat-square)](../../README.md)
[![Read-Only MCP](https://img.shields.io/badge/MCP-Read--Only%20Stdio-9046FF?style=flat-square)](src/server.ts)
[![Zero A/R Token Leakage](https://img.shields.io/badge/Token%20Leakage-0%20A%2FR%20Tokens-2ea043?style=flat-square)](test/mcp.test.ts)

> Part of **[DNR (Do Not Resurrect)](../../README.md)** — Kiroween 2026 Official Submission (Frankenstein category, with companion PR bot [`dnr-crew`](https://github.com/nihalnihalani/dnr-crew) for Best Kiro Crew App).

`@dnr/mcp` implements DNR's read-only Model Context Protocol (MCP) stdio server (plan §12.4), invoked via `dnr mcp`. It lets a Kiro agent query whether a file or function has active do-not-resurrect orders **before** editing — returning the revert reason, effective status, and commit/ticket links without exposing raw `(A, R)` token arrays.

---

## Kiro Configuration

Registered automatically by `dnr init` in `.kiro/settings/mcp.json` (and bundled in [`powers/dnr/mcp.json`](../../powers/dnr/mcp.json)):

```json
{
  "mcpServers": {
    "dnr": {
      "command": "dnr",
      "args": ["mcp"],
      "env": {},
      "disabled": false,
      "autoApprove": ["explain_function", "list_orders_for_file"]
    }
  }
}
```

See [`.kiro/settings/mcp.json`](../../.kiro/settings/mcp.json) in this repository for the live workspace config.

---

## Exposed Tools

Server identity: `name: "dnr"`, `version: "0.1.0"` (`MCP_VERSION`), transport: `StdioServerTransport` (`@modelcontextprotocol/sdk`).

Both tools declare strict MCP annotations: `{ readOnlyHint: true, idempotentHint: true, openWorldHint: false }`.

### 1. `explain_function`

Ask whether any active (non-retired) DNR order covers a specific function or method.

- **Input schema:**
  ```json
  {
    "file": "django/db/models/sql/query.py",
    "qualname": "Query.clear_ordering"
  }
  ```
- **Output (`ExplainResult`):**
  ```json
  {
    "orders": [
      {
        "id": "dnr-43933a1dca",
        "effective_status": "approved",
        "reason": "Reverted \"Fixed #26434 -- Removed faulty clearing of ordering field when missing from explicit grouping.\"",
        "links": [
          { "rel": "revert", "url": "https://github.com/django/django/commit/43933a1dca07047e95ec990d9289d0212668009e" },
          { "rel": "original", "url": "https://github.com/django/django/commit/ea3a71c2d09f8281d8a50ed20e40e1fb13db5cd9" },
          { "rel": "ticket", "url": "https://code.djangoproject.com/ticket/26434" }
        ]
      }
    ]
  }
  ```
- **Behavior:** Normalizes `./` and Windows path separators, filters out `retired` orders, and derives each approved order's live `effective_status` (`approved`, `stale`, `relanded`, etc.) against `HEAD` via `@dnr/hook` `deriveStatus` (falling back to stored status if git or grammars are unavailable).
- **CLI equivalent:** `dnr explain <file> <qualname>`.

### 2. `list_orders_for_file`

List every active (non-retired) DNR order that covers at least one unit in a file.

- **Input schema:**
  ```json
  {
    "file": "django/db/models/sql/query.py"
  }
  ```
- **Output (`ListResult`):**
  ```json
  {
    "orders": [
      {
        "id": "dnr-43933a1dca",
        "qualnames": ["Query.clear_ordering"],
        "reason": "Reverted \"Fixed #26434 -- Removed faulty clearing of ordering field when missing from explicit grouping.\""
      }
    ]
  }
  ```
- Returns `{ "orders": [] }` when no active order covers the file.

---

## Zero `A`/`R` Token Leakage & Honest Threat-Model Scope

- Neither `explain_function` nor `list_orders_for_file` ever serializes an order's `A` or `R` token arrays, `post_revert_hash`, or `c_state_ref` payloads. This contract is verified directly over real stdio in [`test/mcp.test.ts`](test/mcp.test.ts) (`P12-04`).
- **Honest security note ([`docs/threat-model.md`](../../docs/threat-model.md)):** Because `.dnr/orders/*.json` files are committed in the repository, an agent with file-read access can still inspect them on disk. Hiding `A`/`R` in MCP responses keeps agent context concise and focused on human rationale; defense against paraphrase evasion relies on matching and proximity scoring rather than token secrecy.

---

## Programmatic API (`src/index.ts`)

| Export | Description |
|---|---|
| `createDnrMcpServer({ cwd, env? })` | Constructs the configured `McpServer` instance with `explain_function` and `list_orders_for_file` registered |
| `runMcpStdio({ cwd, env? })` | Connects `createDnrMcpServer` to `StdioServerTransport` (entry point for `dnr mcp` and [`src/bin.ts`](src/bin.ts)) |
| `explainFunction(ctx, { file, qualname })` | Direct query returning `Promise<ExplainResult>` (also used by `dnr explain`) |
| `listOrdersForFile(ctx, { file })` | Direct query returning `Promise<ListResult>` |
| `MCP_VERSION` | `'0.1.0'` |

---

## Testing & Verification Status

```bash
pnpm -F @dnr/mcp test
```

- **Verified (`P12-04`):** [`test/mcp.test.ts`](test/mcp.test.ts) spawns the real stdio MCP server over `StdioClientTransport`, verifies exactly two read-only tools are registered, checks `explain_function` and `list_orders_for_file` outputs against a real temporary git repo, and asserts zero `A`/`R` token leakage.
- **Pending (`P12-05`):** A live Kiro CLI session invoking `explain_function` prior to editing is tracked as open in [`docs/acceptance-matrix.md`](../../docs/acceptance-matrix.md) and [`docs/kiro-usage.md`](../../docs/kiro-usage.md).
