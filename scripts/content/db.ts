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

export function applySchema(db: ContentDb): void {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schema);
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
  ).run({ key: 'schema_version', value: '1' });
  db.prepare(
    `INSERT INTO content_meta (key, value) VALUES (@key, @value)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run({ key: 'initialized_at', value: now });

  return db;
}

export function nowIso(): string {
  return new Date().toISOString();
}
