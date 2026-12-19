/**
 * Dry-fetch Premier League fixtures for one season.
 * Logs a summary only — does not write to SQLite (that's M1.3).
 *
 * Usage:
 *   npm run content:dry-fetch
 *   npm run content:dry-fetch -- --season=2023
 */
import { ApiFootballClient } from './api-football/client';
import { requireApiFootballKey } from './api-football/env';
import { PREMIER_LEAGUE_ID } from './api-football/types';

function parseSeason(argv: string[]): number {
  const flag = argv.find((a) => a.startsWith('--season='));
  if (flag) {
    const year = Number(flag.slice('--season='.length));
    if (!Number.isInteger(year) || year < 1990) {
      throw new Error(`Invalid --season value: ${flag}`);
    }
    return year;
  }
  // Free tier currently covers roughly Year-4 … Year-2; 2023 is a safe default in 2026.
  return 2023;
}

async function main(): Promise<void> {
  const season = parseSeason(process.argv.slice(2));
  const apiKey = requireApiFootballKey();
  const client = new ApiFootballClient({ apiKey });

  console.log(
    `Dry-fetch: Premier League (id=${PREMIER_LEAGUE_ID}) season ${season}…`,
  );

  const fixtures = await client.getFixtures({
    league: PREMIER_LEAGUE_ID,
    season,
  });

  const finished = fixtures.filter((f) => f.fixture.status.short === 'FT');
  const byRound = new Map<string, number>();
  for (const f of fixtures) {
    const round = f.league.round;
    byRound.set(round, (byRound.get(round) ?? 0) + 1);
  }

  console.log(`Results: ${fixtures.length} fixtures (${finished.length} FT)`);
  if (client.lastRateLimit) {
    const rl = client.lastRateLimit;
    console.log(
      `Rate limit: minute ${rl.minuteRemaining ?? '?'}/${rl.minuteLimit ?? '?'} remaining, day ${rl.dayRemaining ?? '?'}/${rl.dayLimit ?? '?'} remaining`,
    );
  }

  const sample = fixtures.slice(0, 5);
  for (const f of sample) {
    const date = f.fixture.date.slice(0, 10);
    console.log(
      `  #${f.fixture.id} ${date}  ${f.teams.home.name} ${f.goals.home ?? '-'}–${f.goals.away ?? '-'} ${f.teams.away.name}  [${f.fixture.status.short}]  ${f.league.round}`,
    );
  }
  if (fixtures.length > sample.length) {
    console.log(`  … and ${fixtures.length - sample.length} more`);
  }

  console.log(`Rounds: ${byRound.size}`);
  console.log('Dry-fetch complete (nothing written to DB).');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
