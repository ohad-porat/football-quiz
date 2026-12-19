/**
 * Import a 15-match 2024/25 Big Six slice into assets/content.sqlite.
 * Re-running is idempotent and preserves curated fields.
 *
 * Usage: npm run content:import
 */
import { ApiFootballClient } from './api-football/client';
import { requireApiFootballKey } from './api-football/env';
import { importBigSixSlice } from './import/pipeline';
import { SLICE_MATCH_COUNT, SLICE_SEASON } from './import/slice';
import { CONTENT_DB_PATH } from './paths';

async function main(): Promise<void> {
  const client = new ApiFootballClient({ apiKey: requireApiFootballKey() });
  console.log(
    `Importing ${SLICE_MATCH_COUNT} Big Six fixtures from PL ${SLICE_SEASON}/${SLICE_SEASON + 1}…`,
  );
  const result = await importBigSixSlice({ client });
  console.log(`Wrote ${CONTENT_DB_PATH}`);
  console.log(
    `Season ${result.season}: ${result.matches} matches, ${result.clubs} clubs, ${result.players} players`,
  );
  console.log(`Fixture IDs: ${result.fixtureIds.join(', ')}`);
  if (client.lastRateLimit) {
    const rl = client.lastRateLimit;
    console.log(
      `Rate limit: minute ${rl.minuteRemaining ?? '?'}/${rl.minuteLimit ?? '?'} remaining, day ${rl.dayRemaining ?? '?'}/${rl.dayLimit ?? '?'} remaining`,
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
