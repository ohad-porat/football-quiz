import fs from 'node:fs';
import path from 'node:path';

import Database from 'better-sqlite3';

import { CONTENT_DB_PATH, SCHEMA_PATH } from './paths';

export type ContentDb = Database.Database;

export function openContentDb(dbPath: string = CONTENT_DB_PATH): ContentDb {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  return db;
}

function migratePlayersPitchName(db: ContentDb): void {
  const columns = db.prepare(`PRAGMA table_info(players)`).all() as Array<{
    name: string;
  }>;
  if (columns.some((column) => column.name === 'pitch_name')) {
    return;
  }

  db.exec(`ALTER TABLE players ADD COLUMN pitch_name TEXT NOT NULL DEFAULT ''`);
}

function migrateLineupKitColors(db: ContentDb): void {
  const columns = db.prepare(`PRAGMA table_info(match_team_lineups)`).all() as Array<{
    name: string;
  }>;
  const names = new Set(columns.map((column) => column.name));
  for (const column of ['player_primary', 'player_border', 'gk_primary', 'gk_border']) {
    if (!names.has(column)) {
      db.exec(`ALTER TABLE match_team_lineups ADD COLUMN ${column} TEXT`);
    }
  }
}

function migrateLineupKitCurated(db: ContentDb): void {
  const columns = db.prepare(`PRAGMA table_info(match_team_lineups)`).all() as Array<{
    name: string;
  }>;
  if (columns.some((column) => column.name === 'kit_curated')) {
    return;
  }

  db.exec(
    `ALTER TABLE match_team_lineups ADD COLUMN kit_curated INTEGER NOT NULL DEFAULT 0`,
  );
}

export function applySchema(db: ContentDb): void {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schema);
  migratePlayersPitchName(db);
  migrateLineupKitColors(db);
  migrateLineupKitCurated(db);
  db.prepare(
    `INSERT INTO content_meta (key, value) VALUES (@key, @value)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run({ key: 'schema_version', value: '4' });
}

export function initEmptyContentDb(dbPath: string = CONTENT_DB_PATH): ContentDb {
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
  // Drop leftover WAL/SHM from a previous run
  for (const suffix of ['-wal', '-shm']) {
    const side = `${dbPath}${suffix}`;
    if (fs.existsSync(side)) {
      fs.unlinkSync(side);
    }
  }

  const db = openContentDb(dbPath);
  applySchema(db);

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO content_meta (key, value) VALUES (@key, @value)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run({ key: 'schema_version', value: '4' });
  db.prepare(
    `INSERT INTO content_meta (key, value) VALUES (@key, @value)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run({ key: 'initialized_at', value: now });

  return db;
}

export function nowIso(): string {
  return new Date().toISOString();
}
