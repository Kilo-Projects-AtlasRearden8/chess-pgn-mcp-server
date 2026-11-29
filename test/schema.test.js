import { test } from "node:test";
import assert from "node:assert/strict";
import { toolDefinitions, isKnownTool } from "../tools.js";

test("all tool definitions have valid schemas", () => {
  for (const tool of toolDefinitions) {
    assert.ok(typeof tool.name === "string" && tool.name.length > 0, "tool name");
    assert.ok(
      typeof tool.description === "string" && tool.description.length > 0,
      "tool description"
    );
    assert.ok(tool.inputSchema, "tool has inputSchema");
    assert.strictEqual(tool.inputSchema.type, "object");
    assert.ok(tool.inputSchema.properties, "tool has properties");
    assert.ok(
      Array.isArray(tool.inputSchema.required) || !tool.inputSchema.required,
      "required is array or absent"
    );
    assert.ok(isKnownTool(tool.name), "tool is known");
  }
  const names = toolDefinitions.map((t) => t.name);
  assert.strictEqual(new Set(names).size, names.length, "no duplicate tool names");
});

test("expected chess tools are registered", () => {
  const names = toolDefinitions.map((t) => t.name);
  assert.ok(names.includes("list_games"));
  assert.ok(names.includes("get_fen"));
  assert.ok(names.includes("probe_move"));
  assert.ok(names.includes("import_pgn"));
  assert.strictEqual(names.length, 4);
});

test("list_games schema has optional limit", () => {
  const tool = toolDefinitions.find((t) => t.name === "list_games");
  assert.ok(tool.inputSchema.properties.limit);
  assert.strictEqual(tool.inputSchema.properties.limit.type, "number");
});

test("get_fen schema requires game_id and optional ply", () => {
  const tool = toolDefinitions.find((t) => t.name === "get_fen");
  assert.ok(tool.inputSchema.properties.game_id);
  assert.ok(tool.inputSchema.properties.ply);
  assert.deepStrictEqual(tool.inputSchema.required, ["game_id"]);
});

test("probe_move schema requires game_id and san", () => {
  const tool = toolDefinitions.find((t) => t.name === "probe_move");
  assert.ok(tool.inputSchema.properties.game_id);
  assert.ok(tool.inputSchema.properties.san);
  assert.ok(tool.inputSchema.properties.from_ply);
  assert.deepStrictEqual(tool.inputSchema.required, ["game_id", "san"]);
});

test("import_pgn schema requires pgn", () => {
  const tool = toolDefinitions.find((t) => t.name === "import_pgn");
  assert.ok(tool.inputSchema.properties.pgn);
  assert.deepStrictEqual(tool.inputSchema.required, ["pgn"]);
});
