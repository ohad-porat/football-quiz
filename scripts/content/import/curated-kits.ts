import type { ContentDb } from '../db';
import { nowIso } from '../db';

export type CuratedKit = {
  fixtureId: number;
  clubApiId: number;
  playerPrimary: string;
  playerBorder: string;
  gkPrimary: string;
  gkBorder: string;
};

const CHELSEA_HOME = {
  playerPrimary: '034694',
  playerBorder: 'ffffff',
  gkPrimary: 'ff6a00',
  gkBorder: '034694',
} as const;

const CITY_HOME = {
  playerPrimary: '6cabdd',
  playerBorder: 'ffffff',
  gkPrimary: '2f9e44',
  gkBorder: '2f9e44',
} as const;

const UNITED_HOME = {
  playerPrimary: 'da291c',
  playerBorder: 'ffffff',
  gkPrimary: '1a1a1a',
  gkBorder: '1a1a1a',
} as const;

const LIVERPOOL_HOME = {
  playerPrimary: 'c8102e',
  playerBorder: 'ffffff',
  gkPrimary: '1c1c1c',
  gkBorder: '1c1c1c',
} as const;

const SPURS_HOME = {
  playerPrimary: 'ffffff',
  playerBorder: '132257',
  gkPrimary: 'f5d000',
  gkBorder: '132257',
} as const;

const ARSENAL_AWAY = {
  playerPrimary: '111111',
  playerBorder: 'ffffff',
  gkPrimary: 'e85aad',
  gkBorder: 'e85aad',
} as const;

const CHELSEA_AWAY = {
  playerPrimary: 'e8d3b8',
  playerBorder: '034694',
  gkPrimary: '7ec8e3',
  gkBorder: '034694',
} as const;

/** Kits worn in the shipped 15-match slice. API-Football lineup colors are not reliable. */
export const CURATED_KITS: CuratedKit[] = [
  { fixtureId: 1208029, clubApiId: 49, ...CHELSEA_HOME },
  { fixtureId: 1208029, clubApiId: 50, ...CITY_HOME },
  {
    fixtureId: 1208047,
    clubApiId: 33,
    ...UNITED_HOME,
  },
  {
    fixtureId: 1208047,
    clubApiId: 40,
    playerPrimary: 'f7f4ea',
    playerBorder: 'c8102e',
    gkPrimary: '22a34a',
    gkBorder: '22a34a',
  },
  { fixtureId: 1208059, clubApiId: 47, ...SPURS_HOME },
  { fixtureId: 1208059, clubApiId: 42, ...ARSENAL_AWAY },
  { fixtureId: 1208067, clubApiId: 50, ...CITY_HOME },
  { fixtureId: 1208067, clubApiId: 42, ...ARSENAL_AWAY },
  { fixtureId: 1208094, clubApiId: 40, ...LIVERPOOL_HOME },
  { fixtureId: 1208094, clubApiId: 49, ...CHELSEA_AWAY },
  { fixtureId: 1208125, clubApiId: 49, ...CHELSEA_HOME },
  { fixtureId: 1208125, clubApiId: 42, ...ARSENAL_AWAY },
  {
    fixtureId: 1208147,
    clubApiId: 40,
    playerPrimary: 'c8102e',
    playerBorder: 'ffffff',
    gkPrimary: '22a34a',
    gkBorder: '22a34a',
  },
  { fixtureId: 1208147, clubApiId: 50, ...CITY_HOME },
  { fixtureId: 1208171, clubApiId: 47, ...SPURS_HOME },
  {
    fixtureId: 1208171,
    clubApiId: 49,
    playerPrimary: '034694',
    playerBorder: '034694',
    gkPrimary: '1f8a4c',
    gkBorder: '1f8a4c',
  },
  { fixtureId: 1208218, clubApiId: 40, ...LIVERPOOL_HOME },
  {
    fixtureId: 1208218,
    clubApiId: 33,
    playerPrimary: 'f3efe6',
    playerBorder: 'da291c',
    gkPrimary: '2e8b57',
    gkBorder: '2e8b57',
  },
  {
    fixtureId: 1208249,
    clubApiId: 50,
    playerPrimary: '6cabdd',
    playerBorder: 'ffffff',
    gkPrimary: '3cbf6e',
    gkBorder: '3cbf6e',
  },
  { fixtureId: 1208249, clubApiId: 49, ...CHELSEA_AWAY },
  { fixtureId: 1208280, clubApiId: 50, ...CITY_HOME },
  {
    fixtureId: 1208280,
    clubApiId: 40,
    playerPrimary: 'c8102e',
    playerBorder: 'ffffff',
    gkPrimary: '22a34a',
    gkBorder: '22a34a',
  },
  { fixtureId: 1208298, clubApiId: 33, ...UNITED_HOME },
  { fixtureId: 1208298, clubApiId: 42, ...ARSENAL_AWAY },
  { fixtureId: 1208318, clubApiId: 49, ...CHELSEA_HOME },
  { fixtureId: 1208318, clubApiId: 47, ...SPURS_HOME },
  { fixtureId: 1208367, clubApiId: 49, ...CHELSEA_HOME },
  { fixtureId: 1208367, clubApiId: 40, ...LIVERPOOL_HOME },
  { fixtureId: 1208387, clubApiId: 49, ...CHELSEA_HOME },
  { fixtureId: 1208387, clubApiId: 33, ...UNITED_HOME },
];

export function applyCuratedKits(db: ContentDb): number {
  const now = nowIso();
  const update = db.prepare(
    `UPDATE match_team_lineups
     SET player_primary = @playerPrimary,
         player_border = @playerBorder,
         gk_primary = @gkPrimary,
         gk_border = @gkBorder,
         kit_curated = 1,
         updated_at = @now
     WHERE match_id = (
       SELECT id FROM matches WHERE api_football_id = @fixtureId
     )
     AND club_id = (
       SELECT id FROM clubs WHERE api_football_id = @clubApiId
     )`,
  );

  let updated = 0;
  const apply = db.transaction(() => {
    for (const kit of CURATED_KITS) {
      const result = update.run({ ...kit, now });
      updated += result.changes;
    }
  });
  apply();
  return updated;
}
