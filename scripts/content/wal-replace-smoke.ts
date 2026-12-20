/**
 * Prove that replacing a WAL-mode SQLite file must also drop -wal/-shm sidecars.
 * Android expo-sqlite import currently copies only the main file.
 *
 * Usage: npm run content:wal-replace-smoke
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import Database from 'better-sqlite3';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function writeWalDb(dbPath: string, value: string): void {
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec('CREATE TABLE IF NOT EXISTS t (v TEXT)');
  db.prepare('DELETE FROM t').run();
  db.prepare('INSERT INTO t (v) VALUES (?)').run(value);
  db.close();
}

function readValue(dbPath: string): string {
  const db = new Database(dbPath, { readonly: true });
  const row = db.prepare('SELECT v FROM t').get() as { v: string };
  db.close();
  return row.v;
}

function sidecarPaths(dbPath: string): string[] {
  return [`${dbPath}-wal`, `${dbPath}-shm`, `${dbPath}-journal`];
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'football-quiz-wal-replace-'));
const dest = path.join(dir, 'content.sqlite');
const snapshot = path.join(dir, 'snapshot.sqlite');

try {
  writeWalDb(dest, 'OLD');

  const live = new Database(dest);
  live.pragma('journal_mode = WAL');
  live.prepare('UPDATE t SET v = ?').run('STALE');
  const walPath = `${dest}-wal`;
  const shmPath = `${dest}-shm`;
  assert(fs.existsSync(walPath), 'WAL sidecar exists after a write');
  const staleWal = fs.readFileSync(walPath);
  const staleShm = fs.existsSync(shmPath) ? fs.readFileSync(shmPath) : null;
  live.close();

  writeWalDb(snapshot, 'NEW');

  // Android-like overwrite: replace only the main file, then restore leftover sidecars.
  fs.copyFileSync(snapshot, dest);
  fs.writeFileSync(walPath, staleWal);
  if (staleShm) {
    fs.writeFileSync(shmPath, staleShm);
  }

  const unsafeValue = readValue(dest);
  assert(
    unsafeValue !== 'NEW',
    `unsafe overwrite should not silently serve the new snapshot, got ${unsafeValue}`,
  );

  for (const sidecar of sidecarPaths(dest)) {
    if (fs.existsSync(sidecar)) {
      fs.unlinkSync(sidecar);
    }
  }
  fs.copyFileSync(snapshot, dest);
  assert(readValue(dest) === 'NEW', 'safe replace serves the new snapshot');

  console.log('wal replace smoke passed');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
