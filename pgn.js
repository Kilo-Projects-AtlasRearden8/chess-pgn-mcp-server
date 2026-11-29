import { Chess } from "chess.js";

const TAG_RE = /^\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/;
const RESULT_TOKENS = new Set(["1-0", "0-1", "1/2-1/2", "*"]);
const MOVE_NUMBER_RE = /^\d+\.+$/;
const ANNOTATION_RE = /[!?]+$/;

export function parsePgn(text) {
  const cleaned = String(text ?? "").replace(/^\ufeff/, "");
  const headers = {};
  let inMoves = false;
  let moveText = "";

  for (const line of cleaned.split("\n")) {
    const stripped = line.trim();
    if (!stripped) {
      inMoves = true;
      continue;
    }
    const m = stripped.match(TAG_RE);
    if (m && !inMoves) {
      headers[m[1]] = m[2];
      continue;
    }
    inMoves = true;
    moveText += " " + stripped;
  }

  let body = moveText
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;[^\n]*/g, " ")
    .replace(/\([^()]*\)/g, " ");

  const tokens = body.split(/\s+/);
  const moves = [];
  let result = null;
  const game = new Chess();
  let ply = 0;

  for (const tok of tokens) {
    if (!tok) continue;
    if (RESULT_TOKENS.has(tok)) {
      result = tok;
      continue;
    }
    if (MOVE_NUMBER_RE.test(tok)) continue;
    const san = tok.replace(ANNOTATION_RE, "");
    if (!san) continue;
    const before = game.fen();
    const moved = game.move(san);
    if (!moved) {
      throw new Error(`Illegal or unparseable move at ply ${ply + 1}: ${san}`);
    }
    ply++;
    moves.push({ ply, san: moved.san, beforeFen: before, afterFen: game.fen() });
  }

  return { headers, moves, result, plyCount: ply };
}
