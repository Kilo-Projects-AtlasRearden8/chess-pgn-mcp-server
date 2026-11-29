# Chess PGN MCP Server

A local-first MCP (Model Context Protocol) server that exposes chess PGN games and positions to AI assistants over stdio. List games, get the FEN of any position, and probe whether a SAN move is legal — all against a local JSON file on your machine. No API keys, no accounts, no cloud, and no games ever leave your computer.

Built and maintained by **Asdale Dynamics, LLC** (Indiana, formed October 2026) — beginner-friendly AI education, books, and practical tools you can use or sell. Learn more at dylanasdale.github.io and in _The Massive AI Manual_.

## What this is for

If you keep a local library of chess PGN files (exports from Lichess/chess.com, tournament books, your own games) and want an AI assistant to help you study them, this server lets the assistant:

- **List games** in your local PGN library, with headers (White, Black, Event, Date, Result) and move counts.
- **Get the FEN** of any position in a game, by ply number (half-move), defaulting to the end of the game.
- **Probe a move**: ask whether a SAN move (e.g. `e4`, `Nf3`, `O-O`, `Qxf7#`) is legal from a given position, and get the resulting FEN.

It is designed to be approachable: plain English, local-first so your games never get uploaded, and usable from any MCP-compatible AI assistant or MCP client.

## Tools

The server exposes these tools over stdio. Every tool returns JSON.

| Tool | What it does |
|------|--------------|
| `import_pgn` | Import a single PGN game (tag pairs + moves) into local storage and return its game ID. |
| `list_games` | List all stored games, newest first, with headers and move counts. Optional `limit`. |
| `get_fen` | Get the FEN, side to move, and fullmove number of a game at a given ply (default: end of game). |
| `probe_move` | Check whether a SAN move is legal from a position (default: end of game) and return the resulting FEN. |

## Usage

### 1. Install

```bash
npm install
```

### 2. Run the server

```bash
npm start
```

The server speaks MCP over stdio. Connect it to any MCP-compatible AI assistant or MCP client (for example, an MCP Inspector or an MCP-enabled editor).

Your games are stored in `data/games.json` (relative to where you run the server). You can move the data folder elsewhere with the `CHESS_PGN_DATA_DIR` environment variable:

```bash
CHESS_PGN_DATA_DIR=/some/other/folder npm start
```

### 3. Configure an MCP client

Add this server to your MCP client config (paths depend on your client):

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

### 4. Example session

With an MCP client connected, you can ask your assistant things like:

- "Import this PGN game into my library." (paste the PGN text)
- "List my chess games."
- "What's the FEN of game 1 after 10 moves?"
- "Show me the starting position FEN of game 3."
- "Is Nxe5 legal in game 1 right now?"
- "If I play Qxf7# in this position, what is the resulting FEN and is it checkmate?"

The assistant calls the tools for you and reads back the results.

## Tests

```bash
npm test
```

Tests cover:

- Tool schemas (names, descriptions, input schemas, required fields, no duplicates)
- PGN import (valid games, rejected empty or unparseable games)
- Listing games, newest first, with optional limit
- FEN retrieval at ply 0 (initial position), intermediate plies, and end of game
- Move probing: legal moves, illegal moves, mid-game positions, unknown game IDs, out-of-range plies
- Persistence of imported games to the local JSON file

Tests run against a temporary data folder so your real data is never touched.

## Local-first, no keys

- Data is stored in a local JSON file — nothing is sent anywhere.
- No API keys, no sign-up, no external services required.
- No secrets or personal data are ever stored in this project.

## About

**Asdale Dynamics, LLC** is Dylan Asdale's Indiana LLC (formed October 2026), focused on beginner-friendly AI education, books and guides, and practical open-source tools. Dylan is a registered nurse turned AI author; his book _The Massive AI Manual_ and hub site dylanasdale.github.io explain AI "like a friend would": plain English, step by step, never condescending.

This project is published under the MIT License. See [LICENSE](./LICENSE).

Copyright (c) 2026 Asdale Dynamics, LLC
