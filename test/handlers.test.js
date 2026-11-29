import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { toolDefinitions, handlers } from "../tools.js";
import { Chess } from "chess.js";

const TEST_DIR = join(process.cwd(), "test", ".tmp-data");
const TEST_FILE = join(TEST_DIR, "games.json");

const SCHOLAR = `[Event "Test Game"]
[Site "Local Test"]
[Date "2026.11.29"]
[Round "1"]
[White "White"]
[Black "Black"]
[Result "1-0"]

1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0`;

const SCHOLAR_MOVES = ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"];

async function setTestStore(store) {
  await mkdir(TEST_DIR, { recursive: true });
  await writeFile(TEST_FILE, JSON.stringify(store, null, 2) + "\n", "utf8");
}

beforeEach(async () => {
  process.env.CHESS_PGN_DATA_DIR = TEST_DIR;
  await setTestStore({
    games: [],
    meta: { created_at: "2026-01-01T00:00:00.000Z", version: 1 },
  });
});

after(async () => {
  delete process.env.CHESS_PGN_DATA_DIR;
  await rm(TEST_DIR, { recursive: true, force: true }).catch(() => {});
});

test("all registered tools have handlers", () => {
  for (const tool of toolDefinitions) {
    assert.ok(typeof handlers[tool.name] === "function", `handler for ${tool.name}`);
  }
});

test("import_pgn stores a scholar's mate game", async () => {
  const result = await handlers.import_pgn({ pgn: SCHOLAR });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.id, "1");
  assert.strictEqual(result.plyCount, 7);
  assert.strictEqual(result.result, "1-0");
  assert.strictEqual(result.game.headers.White, "White");
  assert.strictEqual(result.game.headers.Black, "Black");
  assert.strictEqual(result.game.headers.Result, "1-0");
});

test("import_pgn rejects PGN with no moves", async () => {
  const result = await handlers.import_pgn({
    pgn: '[Event "Empty"]\n\n*',
  });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error);
});

test("import_pgn rejects unparseable moves", async () => {
  const result = await handlers.import_pgn({
    pgn: '[Event "Bad"]\n\n1. z9 1-0',
  });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error);
});

test("list_games returns imported games", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  await handlers.import_pgn({ pgn: SCHOLAR });

  const listed = await handlers.list_games({});
  assert.strictEqual(listed.ok, true);
  assert.strictEqual(listed.count, 2);
  assert.strictEqual(listed.games[0].id, "2");
  assert.strictEqual(listed.games[1].id, "1");

  const limited = await handlers.list_games({ limit: 1 });
  assert.strictEqual(limited.count, 1);
});

test("list_games is empty with no games", async () => {
  const listed = await handlers.list_games({});
  assert.strictEqual(listed.ok, true);
  assert.strictEqual(listed.count, 0);
  assert.deepStrictEqual(listed.games, []);
});

test("get_fen returns initial position at ply 0", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const result = await handlers.get_fen({ game_id: "1", ply: 0 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.ply, 0);
  assert.strictEqual(result.fen, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  assert.strictEqual(result.turn, "w");
  assert.strictEqual(result.fullmoveNumber, 1);
});

test("get_fen returns position after final ply", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const expected = new Chess();
  for (const san of SCHOLAR_MOVES) expected.move(san);

  const result = await handlers.get_fen({ game_id: "1" });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.ply, 7);
  assert.strictEqual(result.fen, expected.fen());
  assert.strictEqual(result.turn, expected.turn());
  assert.strictEqual(result.fullmoveNumber, 4);
});

test("get_fen returns position at an intermediate ply", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const expected = new Chess();
  expected.move("e4");
  expected.move("e5");

  const result = await handlers.get_fen({ game_id: "1", ply: 2 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.fen, expected.fen());
  assert.strictEqual(result.turn, "w");
});

test("get_fen rejects unknown game id", async () => {
  const result = await handlers.get_fen({ game_id: "999" });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error.includes("not found"));
});

test("get_fen rejects ply out of range", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const result = await handlers.get_fen({ game_id: "1", ply: 99 });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error.includes("between 0 and 7"));
});

test("probe_move accepts a legal opening move", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const expected = new Chess();
  expected.move("e4");

  const result = await handlers.probe_move({ game_id: "1", san: "e4", from_ply: 0 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.from_ply, 0);
  assert.strictEqual(result.san, "e4");
  assert.strictEqual(result.afterFen, expected.fen());
  assert.strictEqual(result.turn, "b");
  assert.strictEqual(result.fullmoveNumber, 1);
  assert.strictEqual(result.inCheck, false);
});

test("probe_move defaults to end of game", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const expected = new Chess();
  for (const san of SCHOLAR_MOVES) expected.move(san);

  // End of game is checkmate, so any probe is illegal and reveals from_ply = 7.
  const result = await handlers.probe_move({ game_id: "1", san: "e4" });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error.includes("at ply 7"));
  assert.strictEqual(result.error.includes("Illegal move"), true);

  // Explicit from_ply at the end reproduces the stored final position.
  const fenResult = await handlers.get_fen({ game_id: "1", ply: 7 });
  assert.strictEqual(fenResult.ok, true);
  assert.strictEqual(fenResult.fen, expected.fen());
});

test("probe_move rejects an illegal move", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const result = await handlers.probe_move({ game_id: "1", san: "Qh5", from_ply: 0 });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error.includes("Illegal move"));
});

test("probe_move accepts a legal mid-game move", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const expected = new Chess();
  for (const san of SCHOLAR_MOVES.slice(0, 5)) expected.move(san);
  expected.move("Nf6");

  const result = await handlers.probe_move({ game_id: "1", san: "Nf6", from_ply: 5 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.from_ply, 5);
  assert.strictEqual(result.afterFen, expected.fen());
});

test("probe_move rejects a repeated piece move as illegal", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const result = await handlers.probe_move({ game_id: "1", san: "Qh5", from_ply: 4 });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error.includes("Illegal move"));
});

test("probe_move rejects unknown game id", async () => {
  const result = await handlers.probe_move({ game_id: "999", san: "e4" });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error.includes("not found"));
});

test("probe_move rejects from_ply out of range", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const result = await handlers.probe_move({ game_id: "1", san: "e4", from_ply: 99 });
  assert.strictEqual(result.ok, false);
  assert.ok(result.error.includes("between 0 and 7"));
});

test("data persists across handler calls via JSON file", async () => {
  await handlers.import_pgn({ pgn: SCHOLAR });
  const raw = await readFile(TEST_FILE, "utf8");
  const store = JSON.parse(raw);
  assert.strictEqual(store.games.length, 1);
  assert.strictEqual(store.games[0].id, "1");
  assert.strictEqual(store.games[0].moves.length, 7);

  const listed = await handlers.list_games({});
  assert.strictEqual(listed.count, 1);
});
