import { openContentDb, type ContentDb } from './db';
import { CURATED_KITS } from './import/curated-kits';
import { CURATED_NAMES } from './import/curated-names';
import { aliasesForDisplayName } from './import/names';
import { BIG_SIX_IDS, SLICE_MATCH_COUNT, SLICE_SEASON } from './import/slice';
import { CONTENT_DB_PATH } from './paths';

export type ValidationIssue = {
  code: string;
  message: string;
};

export type SpotCheck = {
  fixtureId: number;
  summary: string;
  ok: boolean;
  details: string[];
};

export type ContentCounts = {
  competitions: number;
  seasons: number;
  clubs: number;
  players: number;
  aliases: number;
  matches: number;
  lineups: number;
  lineupPlayers: number;
};

export type ValidationReport = {
  ok: boolean;
  dbPath: string;
  counts: ContentCounts;
  issues: ValidationIssue[];
  spotChecks: SpotCheck[];
};

const EXPECTED_LINEUPS = SLICE_MATCH_COUNT * 2;
const EXPECTED_STARTERS = SLICE_MATCH_COUNT * 22;
const ABBREVIATED_NAME = /^[A-Z]\.\s+/;

const SPOT_CHECKS: Array<{
  fixtureId: number;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  mustInclude: string[];
}> = [
  {
    fixtureId: 1208029,
    home: 'Chelsea',
    away: 'Manchester City',
    homeGoals: 0,
    awayGoals: 2,
    mustInclude: ['Cole Palmer', 'Erling Haaland'],
  },
  {
    fixtureId: 1208047,
    home: 'Manchester United',
    away: 'Liverpool',
    homeGoals: 0,
    awayGoals: 3,
    mustInclude: ['Mohamed Salah', 'Bruno Fernandes'],
  },
  {
    fixtureId: 1208059,
    home: 'Tottenham',
    away: 'Arsenal',
    homeGoals: 0,
    awayGoals: 1,
    mustInclude: ['Bukayo Saka', 'Son Heung-Min'],
  },
];

function count(db: ContentDb, table: string): number {
  return (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
}

function addIssue(
  issues: ValidationIssue[],
  code: string,
  message: string,
): void {
  issues.push({ code, message });
}

export function validateContentDb(dbPath: string = CONTENT_DB_PATH): ValidationReport {
  const db = openContentDb(dbPath);
  const issues: ValidationIssue[] = [];

  try {
    const counts: ContentCounts = {
      competitions: count(db, 'competitions'),
      seasons: count(db, 'seasons'),
      clubs: count(db, 'clubs'),
      players: count(db, 'players'),
      aliases: count(db, 'player_aliases'),
      matches: count(db, 'matches'),
      lineups: count(db, 'match_team_lineups'),
      lineupPlayers: count(db, 'match_lineup_players'),
    };

    if (counts.competitions !== 1) {
      addIssue(issues, 'competition-count', `expected 1 competition, got ${counts.competitions}`);
    }
    if (counts.seasons !== 1) {
      addIssue(issues, 'season-count', `expected 1 season, got ${counts.seasons}`);
    }
    if (counts.clubs !== BIG_SIX_IDS.size) {
      addIssue(issues, 'club-count', `expected ${BIG_SIX_IDS.size} clubs, got ${counts.clubs}`);
    }
    if (counts.matches !== SLICE_MATCH_COUNT) {
      addIssue(
        issues,
        'match-count',
        `expected ${SLICE_MATCH_COUNT} matches, got ${counts.matches}`,
      );
    }
    if (counts.lineups !== EXPECTED_LINEUPS) {
      addIssue(
        issues,
        'lineup-count',
        `expected ${EXPECTED_LINEUPS} lineups, got ${counts.lineups}`,
      );
    }
    if (counts.lineupPlayers !== EXPECTED_STARTERS) {
      addIssue(
        issues,
        'starter-count',
        `expected ${EXPECTED_STARTERS} starters, got ${counts.lineupPlayers}`,
      );
    }

    const season = db.prepare(`SELECT year FROM seasons LIMIT 1`).get() as
      | { year: number }
      | undefined;
    if (season?.year !== SLICE_SEASON) {
      addIssue(
        issues,
        'season-year',
        `expected season ${SLICE_SEASON}, got ${season?.year ?? 'none'}`,
      );
    }

    const clubIds = db
      .prepare(`SELECT api_football_id FROM clubs`)
      .all() as Array<{ api_football_id: number }>;
    for (const id of BIG_SIX_IDS) {
      if (!clubIds.some((club) => club.api_football_id === id)) {
        addIssue(issues, 'missing-club', `missing Big Six club api id ${id}`);
      }
    }

    const matchesMissingSides = db
      .prepare(
        `SELECT m.api_football_id AS fixture_id,
                (SELECT COUNT(*) FROM match_team_lineups l WHERE l.match_id = m.id) AS sides
         FROM matches m
         WHERE (SELECT COUNT(*) FROM match_team_lineups l WHERE l.match_id = m.id) != 2`,
      )
      .all() as Array<{ fixture_id: number; sides: number }>;
    for (const row of matchesMissingSides) {
      addIssue(
        issues,
        'missing-lineups',
        `fixture ${row.fixture_id} has ${row.sides} lineups, expected 2`,
      );
    }

    const badLineups = db
      .prepare(
        `SELECT m.api_football_id AS fixture_id, c.name AS club, l.club_id,
                m.home_club_id, m.away_club_id, l.formation,
                (SELECT COUNT(*) FROM match_lineup_players p WHERE p.match_team_lineup_id = l.id) AS starters
         FROM match_team_lineups l
         JOIN matches m ON m.id = l.match_id
         JOIN clubs c ON c.id = l.club_id`,
      )
      .all() as Array<{
      fixture_id: number;
      club: string;
      club_id: number;
      home_club_id: number;
      away_club_id: number;
      formation: string | null;
      starters: number;
    }>;
    for (const row of badLineups) {
      if (row.club_id !== row.home_club_id && row.club_id !== row.away_club_id) {
        addIssue(
          issues,
          'lineup-club',
          `fixture ${row.fixture_id} has a lineup for ${row.club}, which is not in the match`,
        );
      }
      if (row.starters !== 11) {
        addIssue(
          issues,
          'lineup-size',
          `fixture ${row.fixture_id} ${row.club} has ${row.starters} starters, expected 11`,
        );
      }
      if (!row.formation?.trim()) {
        addIssue(
          issues,
          'missing-formation',
          `fixture ${row.fixture_id} ${row.club} is missing a formation`,
        );
      }
    }

    const HEX = /^[0-9a-f]{6}$/;
    const kitRows = db
      .prepare(
        `SELECT m.api_football_id AS fixture_id, c.name AS club, c.api_football_id AS club_api_id,
                l.player_primary, l.player_border, l.gk_primary, l.gk_border, l.kit_curated
         FROM match_team_lineups l
         JOIN matches m ON m.id = l.match_id
         JOIN clubs c ON c.id = l.club_id`,
      )
      .all() as Array<{
      fixture_id: number;
      club: string;
      club_api_id: number;
      player_primary: string | null;
      player_border: string | null;
      gk_primary: string | null;
      gk_border: string | null;
      kit_curated: number;
    }>;
    const curatedByKey = new Map(
      CURATED_KITS.map((kit) => [`${kit.fixtureId}:${kit.clubApiId}`, kit]),
    );
    for (const row of kitRows) {
      for (const [field, value] of [
        ['player_primary', row.player_primary],
        ['player_border', row.player_border],
        ['gk_primary', row.gk_primary],
        ['gk_border', row.gk_border],
      ] as const) {
        if (value !== null && !HEX.test(value)) {
          addIssue(
            issues,
            'kit-hex',
            `fixture ${row.fixture_id} ${row.club} ${field} is not 6-digit hex`,
          );
        }
      }

      const curated = curatedByKey.get(`${row.fixture_id}:${row.club_api_id}`);
      if (!curated) {
        addIssue(
          issues,
          'kit-uncurated',
          `fixture ${row.fixture_id} ${row.club} has no curated kit`,
        );
        continue;
      }
      if (row.kit_curated !== 1) {
        addIssue(
          issues,
          'kit-uncurated',
          `fixture ${row.fixture_id} ${row.club} kit is not marked curated`,
        );
      }
      if (
        row.player_primary !== curated.playerPrimary ||
        row.player_border !== curated.playerBorder ||
        row.gk_primary !== curated.gkPrimary ||
        row.gk_border !== curated.gkBorder
      ) {
        addIssue(
          issues,
          'kit-mismatch',
          `fixture ${row.fixture_id} ${row.club} kit colors do not match the curated match kits`,
        );
      }
    }

    const matchesMissingClubSides = db
      .prepare(
        `SELECT m.api_football_id AS fixture_id
         FROM matches m
         WHERE NOT EXISTS (
           SELECT 1 FROM match_team_lineups l
           WHERE l.match_id = m.id AND l.club_id = m.home_club_id
         )
         OR NOT EXISTS (
           SELECT 1 FROM match_team_lineups l
           WHERE l.match_id = m.id AND l.club_id = m.away_club_id
         )`,
      )
      .all() as Array<{ fixture_id: number }>;
    for (const row of matchesMissingClubSides) {
      addIssue(
        issues,
        'lineup-club',
        `fixture ${row.fixture_id} is missing a home or away lineup`,
      );
    }

    const unfinished = db
      .prepare(`SELECT api_football_id FROM matches WHERE status IS NULL OR status != 'FT'`)
      .all() as Array<{ api_football_id: number }>;
    for (const row of unfinished) {
      addIssue(issues, 'match-status', `fixture ${row.api_football_id} is not FT`);
    }

    const players = db
      .prepare(`SELECT id, display_name, pitch_name, firstname FROM players`)
      .all() as Array<{
      id: number;
      display_name: string;
      pitch_name: string;
      firstname: string | null;
    }>;
    const aliasStmt = db.prepare(
      `SELECT alias FROM player_aliases WHERE player_id = ?`,
    );
    for (const player of players) {
      if (!player.firstname?.trim()) {
        addIssue(
          issues,
          'missing-firstname',
          `${player.display_name} is missing a firstname`,
        );
      }
      if (!player.pitch_name?.trim()) {
        addIssue(
          issues,
          'missing-pitch-name',
          `${player.display_name} is missing a pitch name`,
        );
      }
      if (ABBREVIATED_NAME.test(player.display_name)) {
        addIssue(
          issues,
          'abbreviated-name',
          `${player.display_name} is still an abbreviated lineup name`,
        );
      }
      const aliases = new Set(
        (aliasStmt.all(player.id) as Array<{ alias: string }>).map((row) => row.alias),
      );
      for (const required of aliasesForDisplayName(player.display_name)) {
        if (!aliases.has(required)) {
          addIssue(
            issues,
            'missing-alias',
            `${player.display_name} is missing match alias "${required}"`,
          );
        }
      }
    }

    const namedPlayer = db.prepare(
      `SELECT id, display_name, pitch_name, display_name_curated
       FROM players WHERE api_football_id = ?`,
    );
    const curatedAliases = db.prepare(
      `SELECT alias FROM player_aliases WHERE player_id = ? AND source = 'curated'`,
    );
    for (const entry of CURATED_NAMES) {
      const player = namedPlayer.get(entry.playerApiId) as
        | { id: number; display_name: string; pitch_name: string; display_name_curated: number }
        | undefined;
      const actual = player
        ? (curatedAliases.all(player.id) as Array<{ alias: string }>).map((row) => row.alias)
        : [];
      const expected = new Set([entry.displayName, entry.pitchName, ...entry.extraNames]);
      if (
        !player ||
        player.display_name !== entry.displayName ||
        player.pitch_name !== entry.pitchName ||
        player.display_name_curated !== 1 ||
        actual.length !== expected.size ||
        !actual.every((alias) => expected.has(alias))
      ) {
        addIssue(issues, 'name-mismatch', `${entry.displayName} does not match the names file`);
      }
    }

    const meta = db
      .prepare(`SELECT value FROM content_meta WHERE key = 'imported_slice'`)
      .get() as { value: string } | undefined;
    if (!meta) {
      addIssue(issues, 'missing-meta', 'content_meta.imported_slice is missing');
    } else {
      try {
        const parsed = JSON.parse(meta.value) as {
          season?: number;
          matchCount?: number;
          fixtureIds?: number[];
        };
        if (parsed.season !== SLICE_SEASON || parsed.matchCount !== SLICE_MATCH_COUNT) {
          addIssue(issues, 'slice-meta', 'imported_slice meta does not match the 15-match 2024 slice');
        }
        if ((parsed.fixtureIds?.length ?? 0) !== SLICE_MATCH_COUNT) {
          addIssue(issues, 'slice-meta', 'imported_slice meta is missing fixture IDs');
        }
      } catch {
        addIssue(issues, 'slice-meta', 'imported_slice meta is not valid JSON');
      }
    }

    const spotChecks = SPOT_CHECKS.map((expected) => spotCheckMatch(db, expected));
    for (const check of spotChecks) {
      if (!check.ok) {
        addIssue(issues, 'spot-check', `${check.summary}: ${check.details.join('; ')}`);
      }
    }

    return {
      ok: issues.length === 0,
      dbPath,
      counts,
      issues,
      spotChecks,
    };
  } finally {
    db.close();
  }
}

function spotCheckMatch(
  db: ContentDb,
  expected: (typeof SPOT_CHECKS)[number],
): SpotCheck {
  const details: string[] = [];
  const match = db
    .prepare(
      `SELECT m.home_goals, m.away_goals, hc.name AS home, ac.name AS away
       FROM matches m
       JOIN clubs hc ON hc.id = m.home_club_id
       JOIN clubs ac ON ac.id = m.away_club_id
       WHERE m.api_football_id = ?`,
    )
    .get(expected.fixtureId) as
    | { home_goals: number; away_goals: number; home: string; away: string }
    | undefined;

  const summary = match
    ? `${match.home} ${match.home_goals}-${match.away_goals} ${match.away}`
    : `fixture ${expected.fixtureId}`;

  if (!match) {
    return {
      fixtureId: expected.fixtureId,
      summary,
      ok: false,
      details: ['match is missing'],
    };
  }

  if (
    match.home !== expected.home ||
    match.away !== expected.away ||
    match.home_goals !== expected.homeGoals ||
    match.away_goals !== expected.awayGoals
  ) {
    details.push(
      `expected ${expected.home} ${expected.homeGoals}-${expected.awayGoals} ${expected.away}`,
    );
  }

  const names = db
    .prepare(
      `SELECT p.display_name
       FROM matches m
       JOIN match_team_lineups l ON l.match_id = m.id
       JOIN match_lineup_players lp ON lp.match_team_lineup_id = l.id
       JOIN players p ON p.id = lp.player_id
       WHERE m.api_football_id = ?`,
    )
    .all(expected.fixtureId) as Array<{ display_name: string }>;
  if (names.length !== 22) {
    details.push(`expected 22 starters, got ${names.length}`);
  }
  for (const required of expected.mustInclude) {
    if (!names.some((row) => row.display_name === required)) {
      details.push(`missing ${required}`);
    }
  }

  return {
    fixtureId: expected.fixtureId,
    summary,
    ok: details.length === 0,
    details,
  };
}

export function formatValidationReport(report: ValidationReport): string {
  const lines = [
    `Content DB: ${report.dbPath}`,
    `Counts: ${report.counts.matches} matches, ${report.counts.clubs} clubs, ${report.counts.players} players, ${report.counts.lineups} lineups, ${report.counts.lineupPlayers} starters`,
    'Spot checks:',
    ...report.spotChecks.map((check) => {
      const status = check.ok ? 'ok' : 'FAIL';
      const extra = check.ok ? '' : ` (${check.details.join('; ')})`;
      return `  [${status}] ${check.fixtureId} ${check.summary}${extra}`;
    }),
  ];

  if (report.ok) {
    lines.push('Validation passed');
  } else {
    lines.push(`Validation failed (${report.issues.length}):`);
    for (const issue of report.issues) {
      lines.push(`  - ${issue.code}: ${issue.message}`);
    }
  }

  return lines.join('\n');
}
