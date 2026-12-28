import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { READ_SCHEMA_VERSION_SQL, migrationSql } from './queries';

export const PROGRESS_DATABASE_NAME = 'progress.sqlite';

let opening: Promise<SQLiteDatabase> | null = null;

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(PROGRESS_DATABASE_NAME);
  try {
    const row = await db.getFirstAsync<{ user_version: number }>(READ_SCHEMA_VERSION_SQL);
    const sql = migrationSql(row?.user_version ?? 0);
    if (sql) {
      await db.withTransactionAsync(() => db.execAsync(sql));
    }
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

/** One shared connection to the player's progress database. */
export function openProgressDatabase(): Promise<SQLiteDatabase> {
  if (!opening) {
    opening = openAndMigrate().catch((error: unknown) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}
