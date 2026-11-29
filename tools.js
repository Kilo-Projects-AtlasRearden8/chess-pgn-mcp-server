import { readStore, writeStore, nextId, nowIso } from "./storage.js";
import { parsePgn } from "./pgn.js";
import { Chess } from "chess.js";

const gameIdSchema = {
  type: "string",
  description: "Game ID, as returned by import_pgn or list_games.",
};

const plySchema = {
  type: "number",
  description: "Ply (half-move) number. 0 is the initial position; the position after N moves is ply N. Defaults to the end of the game.",
  minimum: 0,
};

const sanSchema = {
  type: "string",
  description: "A chess move in Standard Algebraic Notation (SAN), e.g. 'e4', 'Nf3', 'O-O', 'Qxf7#'.",
};

export const listGamesTool = {
  name: "list_games",
  description: "List all chess games stored locally, with headers and move counts.",
  inputSchema: {
    type: "object",
    properties: {
      limit: {
        type: "number",
        description: "Maximum number of games to return.",
        minimum: 1,
      },
    },
    additionalProperties: false,
  },
};

export const getFenTool = {
  name: "get_fen",
  description: "Get the FEN position of a game at a given ply (default: end of game).",
  inputSchema: {
    type: "object",
    properties: {
      game_id: gameIdSchema,
      ply: plySchema,
    },
    required: ["game_id"],
    additionalProperties: false,
  },
};

export const probeMoveTool = {
  name: "probe_move",
  description: "Probe whether a SAN move is legal from a position and return the resulting FEN.",
  inputSchema: {
    type: "object",
    properties: {
      game_id: gameIdSchema,
      san: sanSchema,
      from_ply: plySchema,
    },
    required: ["game_id", "san"],
    additionalProperties: false,
  },
};

export const importPgnTool = {
  name: "import_pgn",
  description: "Import a single PGN game into local storage and return its ID.",
  inputSchema: {
    type: "object",
    properties: {
      pgn: {
        type: "string",
        description: "PGN text of a single chess game, including tag pairs and moves.",
      },
    },
    required: ["pgn"],
    additionalProperties: false,
  },
};

export const toolDefinitions = [
  listGamesTool,
  getFenTool,
  probeMoveTool,
  importPgnTool,
];

const toolNames = new Set(toolDefinitions.map((t) => t.name));

export function isKnownTool(name) {
  return toolNames.has(name);
}

function findGame(store, gameId) {
  return store.games.find((g) => g.id === gameId);
}

function gameSummary(game) {
  return {
    id: game.id,
    headers: {
      Event: game.headers.Event || "",
      White: game.headers.White || "",
      Black: game.headers.Black || "",
      Date: game.headers.Date || "",
      Result: game.headers.Result || game.result || "",
    },
    plyCount: game.plyCount,
    result: game.result || "",
  };
}

export const handlers = {
  list_games: async (args) => {
    const store = await readStore();
    let games = [...store.games].reverse();
    if (args.limit !== undefined && Number.isFinite(Number(args.limit))) {
      games = games.slice(0, Number(args.limit));
    }
    return { ok: true, count: games.length, games: games.map(gameSummary) };
  },

  import_pgn: async (args) => {
    let parsed;
    try {
      parsed = parsePgn(args.pgn);
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
    if (parsed.moves.length === 0) {
      return { ok: false, error: "PGN contains no moves" };
    }
    const store = await readStore();
    const id = nextId(store);
    const game = {
      id,
      headers: parsed.headers,
      result: parsed.result || null,
      plyCount: parsed.plyCount,
      moves: parsed.moves,
      pgn: args.pgn,
      meta: { created_at: nowIso(), source: "import_pgn" },
    };
    store.games.push(game);
    await writeStore(store);
    return {
      ok: true,
      id,
      game: gameSummary(game),
      plyCount: game.plyCount,
      result: game.result,
    };
  },

  get_fen: async (args) => {
    const store = await readStore();
    const game = findGame(store, args.game_id);
    if (!game) {
      return { ok: false, error: `Game ${args.game_id} not found` };
    }
    const ply = args.ply !== undefined ? Number(args.ply) : game.plyCount;
    if (!Number.isFinite(ply) || ply < 0 || ply > game.plyCount) {
      return { ok: false, error: `Ply must be between 0 and ${game.plyCount}` };
    }
    const chess = new Chess();
    const fen = ply === 0 ? chess.fen() : game.moves[ply - 1].afterFen;
    chess.load(fen);
    const parts = chess.fen().split(" ");
    return {
      ok: true,
      game_id: game.id,
      ply,
      fen: chess.fen(),
      turn: chess.turn(),
      fullmoveNumber: Number(parts[5]),
    };
  },

  probe_move: async (args) => {
    const store = await readStore();
    const game = findGame(store, args.game_id);
    if (!game) {
      return { ok: false, error: `Game ${args.game_id} not found` };
    }
    const fromPly = args.from_ply !== undefined ? Number(args.from_ply) : game.plyCount;
    if (!Number.isFinite(fromPly) || fromPly < 0 || fromPly > game.plyCount) {
      return { ok: false, error: `from_ply must be between 0 and ${game.plyCount}` };
    }
    const chess = new Chess();
    const beforeFen = fromPly === 0 ? chess.fen() : game.moves[fromPly - 1].afterFen;
    chess.load(beforeFen);
    let moved;
    try {
      moved = chess.move(args.san);
    } catch (err) {
      return { ok: false, error: `Illegal move "${args.san}" at ply ${fromPly}` };
    }
    if (!moved) {
      return { ok: false, error: `Illegal move "${args.san}" at ply ${fromPly}` };
    }
    const afterFen = chess.fen();
    const parts = afterFen.split(" ");
    return {
      ok: true,
      game_id: game.id,
      from_ply: fromPly,
      san: moved.san,
      beforeFen,
      afterFen,
      turn: chess.turn(),
      fullmoveNumber: Number(parts[5]),
      inCheck: chess.inCheck(),
    };
  },
};
