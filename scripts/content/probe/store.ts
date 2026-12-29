import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

import type { ApiFootballFixture, ApiFootballLineup } from '../api-football/types';

export type ProbeLeague = {
  league: { id: number; name: string };
  seasons: { year: number; coverage: { fixtures: { lineups: boolean } } }[];
};

/** `/fixtures` by id also returns lineups (plus events, statistics, and players). */
export type ProbeMatch = ApiFootballFixture & { lineups?: ApiFootballLineup[] };

/** `requested` can hold ids the API did not return, so a resume does not ask again. */
export type ProbeMatchFile = { requested: number[]; response: ProbeMatch[] };

/**
 * API responses on disk, gzipped and otherwise untouched:
 *
 *   leagues.json.gz
 *   <league>/<season>/fixtures.json.gz
 *   <league>/<season>/matches-<first id>-<count>.json.gz
 *
 * Files are written once, through a rename, so stopping mid-run never leaves a
 * partial file. Delete a file to fetch it again.
 */
export class ProbeStore {
  constructor(private readonly root: string) {}

  readLeagues(): ProbeLeague[] | null {
    return this.read<ProbeLeague[]>('leagues.json.gz');
  }

  writeLeagues(leagues: ProbeLeague[]): void {
    this.write('leagues.json.gz', leagues);
  }

  readFixtures(league: number, season: number): ApiFootballFixture[] | null {
    return this.read<ApiFootballFixture[]>(`${league}/${season}/fixtures.json.gz`);
  }

  writeFixtures(league: number, season: number, fixtures: ApiFootballFixture[]): void {
    this.write(`${league}/${season}/fixtures.json.gz`, fixtures);
  }

  writeMatches(league: number, season: number, file: ProbeMatchFile): void {
    const name = `matches-${file.requested[0]}-${file.requested.length}.json.gz`;
    this.write(`${league}/${season}/${name}`, file);
  }

  *readMatchFiles(league: number, season: number): Generator<ProbeMatchFile> {
    const dir = path.join(this.root, String(league), String(season));
    if (!fs.existsSync(dir)) {
      return;
    }
    for (const name of fs.readdirSync(dir).sort()) {
      if (/^matches-.*\.json\.gz$/.test(name)) {
        yield this.read<ProbeMatchFile>(`${league}/${season}/${name}`)!;
      }
    }
  }

  private read<T>(relative: string): T | null {
    const file = path.join(this.root, relative);
    if (!fs.existsSync(file)) {
      return null;
    }
    return JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8')) as T;
  }

  private write(relative: string, value: unknown): void {
    const file = path.join(this.root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = `${file}.tmp`;
    fs.writeFileSync(temp, gzipSync(JSON.stringify(value)));
    fs.renameSync(temp, file);
  }
}
