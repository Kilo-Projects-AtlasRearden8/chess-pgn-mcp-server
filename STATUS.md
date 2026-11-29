# STATUS

## What was built

A local-first MCP (Model Context Protocol) server exposing chess PGN games and positions to AI assistants via stdio, written in Node.js (ESM). It exposes **4 tools** over stdio:

### Core tools
1. **import_pgn** — Import a single PGN game (tag pairs + moves) into local storage; returns the game ID. Validates moves with chess.js and rejects unparseable/illegal games.
2. **list_games** — List all stored games, newest first, with headers (Event, White, Black, Date, Result), ply count, and result. Optional `limit`.
3. **get_fen** — Get the FEN, side to move, and fullmove number of a game at a given ply (0 = initial position; defaults to end of game).
4. **probe_move** — Check whether a SAN move is legal from a position (defaults to end of game; optional `from_ply`) and return before/after FEN, side to move, fullmove number, and check status.

Data is stored in a local JSON file (`data/games.json`, configurable via `CHESS_PGN_DATA_DIR`). No API keys, no cloud, no external services. Games never leave your machine.

Project structure:
- `server.js` — MCP server entry point, stdio transport, `tools/list` and `tools/call` handlers
- `tools.js` — Tool definitions (JSON schemas) and handler functions for all 4 tools
- `storage.js` — JSON file storage layer (read/write with atomic temp-file writes), `CHESS_PGN_DATA_DIR` override
- `pgn.js` — PGN parser (tags, moves, comments stripped) validated move-by-move with chess.js; records FEN after every ply
- `test/schema.test.js` — Tool schema validation tests (5 tests)
- `test/handlers.test.js` — End-to-end handler tests (20 tests)
- `package.json` — ESM package with @modelcontextprotocol/sdk and chess.js dependencies
- `LICENSE` — MIT License, exact copyright line: "Copyright (c) 2026 Asdale Dynamics, LLC"
- `README.md` — Beginner-friendly docs with Usage section (copy-paste commands), crediting Asdale Dynamics, LLC
- `.gitignore` — Excludes node_modules, data/, test temp dirs, env files
- `idea.md` — STEP 0 quality-gate write-up (VERDICT: BUILD)

## How to run it

```bash
# Install dependencies
npm install

# Run the MCP server (speaks MCP over stdio)
npm start

# Or with a custom data directory
CHESS_PGN_DATA_DIR=/path/to/data npm start
```

Configure an MCP client to connect to this server. Example for an MCP client config:

```json
{
  "mcpServers": {
    "chess-pgn": {
      "command": "node",
      "args": ["/absolute/path/to/chess-pgn-mcp-server/server.js"]
    }
  }
}
```

## Verification results

- **npm test: all 25 tests pass** (5 tool schema tests; 20 handler tests covering import, list, get_fen at ply 0/intermediate/end, probe legal/illegal moves, mid-game probing, unknown game IDs, out-of-range plies, JSON file persistence)
- **Server initializes correctly** over stdio: responds to `initialize` and `tools/list`, exposes all 4 tools with valid schemas
- **End-to-end MCP smoke test passed** over stdio: `initialize` → `tools/list` → `tools/call import_pgn` → `tools/call get_fen` (initial FEN correct) → `tools/call probe_move` (legal move accepted, correct resulting FEN) → `tools/call list_games`
- **Error handling works**: unknown game IDs return `{ok: false, error: "not found"}`; illegal or unparseable moves return structured errors; out-of-range plies rejected
- **MCP protocol compliance** verified with stdio transport (initialize, initialized notification, tools/list, tools/call)
- **No lint/typecheck commands** configured (project uses only Node built-in test runner and MCP SDK; no TypeScript or ESLint setup)
- **No .github/workflows files** (CI/CD intentionally omitted per requirements)

## Known gaps

1. **No persistent server mode** — Server runs once per stdio session; works with MCP clients that manage the lifecycle.
2. **Concurrency** — Atomic temp-file writes but no file locking; concurrent writes from multiple processes could race.
3. **No authentication/authorization** — Local-first design; anyone with file access can read/modify data.
4. **No CI/CD** — No GitHub Actions or other CI configured (per requirements).
5. **No TypeScript** — Plain JavaScript (ESM); no static type checking.
6. **One game per import** — `import_pgn` imports a single PGN game per call; multi-game files must be split beforehand.
7. **Checkmate/stalemate detection** — `probe_move` reports legality and `inCheck`, but not checkmate/stalemate (chess.js 1.4.0 build used does not expose move generation).

**No gaps remain from the plan** — all required capabilities (list games, get FEN, probe moves, local JSON storage, tool schema tests, MIT LICENSE, README, STATUS.md, Asdale Dynamics, LLC credit) are implemented and verified.

---

Built for Asdale Dynamics, LLC (Indiana, formed October 2026) — beginner-friendly AI education and practical tools.
