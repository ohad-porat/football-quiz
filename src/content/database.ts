import { deleteDatabaseAsync } from 'expo-sqlite';

export const CONTENT_DATABASE_NAME = 'content.sqlite';

// Metro resolves bundled SQLite files through require().
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const contentDatabaseAssetId = require('../../assets/content.sqlite') as number;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isMissingDatabaseError(error: unknown): boolean {
  return /not found/i.test(errorMessage(error));
}

function isOpenDatabaseError(error: unknown): boolean {
  return /currently open/i.test(errorMessage(error));
}

/**
 * Drop the on-device content copy, including WAL/SHM sidecars.
 * Android's asset import overwrites only the main file, so leftover sidecars
 * can replay stale pages over a newly shipped snapshot.
 */
export async function clearCopiedContentDatabase(): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await deleteDatabaseAsync(CONTENT_DATABASE_NAME);
      return;
    } catch (error) {
      if (isMissingDatabaseError(error)) {
        return;
      }
      if (isOpenDatabaseError(error) && attempt < 4) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        continue;
      }
      throw error;
    }
  }
}
