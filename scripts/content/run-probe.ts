/**
 * M8 coverage probe. Saves full API responses to `probe-data/` (gitignored).
 * Safe to stop and rerun: saved matches are skipped.
 *
 * Usage:
 *   npm run content:probe -- --max-requests=50
 *   npm run content:probe -- --leagues=39,140 --seasons=2023,2024
 *   npm run content:probe -- --batch-size=1     # free plan: batches need a paid plan
 *
 * In a cloud session where the key is a network secret, prefix the command with:
 *   NODE_USE_ENV_PROXY=1 API_FOOTBALL_KEY=proxy-injected
 */
import { ApiFootballClient } from './api-football/client';
import { requireApiFootballKey } from './api-football/env';
import { PROBE_DATA_DIR } from './paths';
import { PROBE_COMPETITIONS } from './probe/catalog';
import { resilientFetch, runProbe } from './probe/probe';
import { ProbeStore } from './probe/store';

const FLAGS = ['leagues', 'seasons', 'max-requests', 'batch-size'] as const;

function parseFlags(argv: string[]): Partial<Record<(typeof FLAGS)[number], number[]>> {
  const flags: Partial<Record<(typeof FLAGS)[number], number[]>> = {};
  for (const arg of argv) {
    const [, name, value] = /^--([a-z-]+)=(\d+(?:,\d+)*)$/.exec(arg) ?? [];
    const flag = FLAGS.find((f) => f === name);
    if (!flag) {
      throw new Error(`Unknown or invalid option: ${arg}`);
    }
    flags[flag] = value.split(',').map(Number);
  }
  return flags;
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const unknown = flags.leagues?.filter((id) => !PROBE_COMPETITIONS.some((c) => c.id === id));
  if (unknown?.length) {
    throw new Error(`Not in the M8 catalog: ${unknown.join(', ')}`);
  }
  const client = new ApiFootballClient({
    apiKey: requireApiFootballKey(),
    fetchImpl: resilientFetch(),
  });

  const result = await runProbe({
    client,
    store: new ProbeStore(PROBE_DATA_DIR),
    leagueIds: flags.leagues,
    seasons: flags.seasons,
    maxRequests: flags['max-requests']?.[0],
    batchSize: flags['batch-size']?.[0],
    log: console.log,
  });

  const rl = client.lastRateLimit;
  console.log(
    `Stopped: ${result.stopped}. ${result.requests} requests, ${result.matchesSaved} matches saved, ${result.refusedSeasons.length} seasons refused by the plan.`,
  );
  console.log(`Daily quota left: ${rl?.dayRemaining ?? '?'}/${rl?.dayLimit ?? '?'}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  console.error('Saved matches are kept. Rerun to resume.');
  process.exitCode = 1;
});
