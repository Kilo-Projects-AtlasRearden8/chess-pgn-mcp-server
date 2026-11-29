import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const DEFAULT_DATA_DIR = join(process.cwd(), "data");

function dataDir() {
  return process.env.CHESS_PGN_DATA_DIR || DEFAULT_DATA_DIR;
}

function dataFile() {
  return join(dataDir(), "games.json");
}

function nowIso() {
  return new Date().toISOString();
}

function emptyStore() {
  return {
    games: [],
    meta: { created_at: nowIso(), version: 1 },
  };
}

async function ensureDataDir() {
  await mkdir(dataDir(), { recursive: true });
}

async function readStore() {
  try {
    const raw = await readFile(dataFile(), "utf8");
    const store = JSON.parse(raw);
    if (!store || Array.isArray(store)) return emptyStore();
    store.games = Array.isArray(store.games) ? store.games : [];
    return store;
  } catch (err) {
    if (err && err.code === "ENOENT") return emptyStore();
    throw err;
  }
}

async function writeStore(store) {
  await ensureDataDir();
  const file = dataFile();
  const tmp = file + ".tmp";
  await writeFile(tmp, JSON.stringify(store, null, 2) + "\n", "utf8");
  await writeFile(file, JSON.stringify(store, null, 2) + "\n", "utf8");
  try {
    await writeFile(tmp, "", "utf8");
  } catch {}
  return store;
}

function nextId(store) {
  let max = 0;
  for (const game of store.games) {
    const n = Number(game.id);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return String(max + 1);
}

export { dataDir, dataFile, readStore, writeStore, emptyStore, nextId, nowIso };
