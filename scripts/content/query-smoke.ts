/**
 * App content-query smoke against the shipped slice.
 * Usage: npm run content:query-smoke
 */
import { CONTENT_DB_PATH } from './paths';
import { openContentDb } from './db';
import {
  countMatches,
  getMatch,
  listMatches,
  listRunGames,
  listSeasons,
} from './node-repository';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const db = openContentDb(CONTENT_DB_PATH);

try {
  assert(countMatches(db) === 15, 'countMatches is 15');

  const all = listMatches(db);
  assert(all.length === 15, 'listMatches with no filters returns 15');

  const arsenal = listMatches(db, { teamQuery: 'Arsenal' });
  assert(arsenal.length === 4, 'Arsenal plays 4 imported matches');
  assert(
    arsenal.every(
      (match) =>
        match.homeClubName === 'Arsenal' || match.awayClubName === 'Arsenal',
    ),
    'Arsenal query returns only Arsenal matches',
  );

  const expectSearch = (teamQuery: string, count: number) => {
    const found = listMatches(db, { teamQuery }).length;
    assert(found === count, `"${teamQuery}" should find ${count} matches, found ${found}`);
  };

  // Each word can match either team.
  expectSearch('liverpool man', 4);
  expectSearch('man city', 5);
  expectSearch('chelsea liverpool', 2);
  // "v" and "vs" between the teams are ignored.
  expectSearch('liverpool v', 6);
  expectSearch('Liverpool  VS', 6);
  expectSearch('man city vs liverpool', 2);
  expectSearch('liverpool vs. chelsea', 2);
  expectSearch('vs', 15);
  expectSearch('arsenal liverpool', 0);

  const season = listMatches(db, { seasonYear: 2024 });
  assert(season.length === 15, 'season 2024 returns the current slice');

  const seasons = listSeasons(db);
  assert(seasons.length === 1, 'one imported season');
  assert(seasons[0]?.year === 2024, 'imported season year is 2024');

  const first = getMatch(db, 1);
  assert(first !== null, 'match 1 exists');
  assert(first?.homeClubName === 'Chelsea', 'match 1 home is Chelsea');
  assert(first?.awayClubName === 'Manchester City', 'match 1 away is Manchester City');
  assert(first?.apiFootballId === 1208029, 'match 1 carries its API-Football ID');

  assert(getMatch(db, 9999) === null, 'missing match returns null');

  const games = listRunGames(db, [1208029, 1]);
  assert(games.length === 1, 'run games skip matches that are not in the content');
  assert(games[0]?.matchId === 1, 'run game points at the match to play again');
  assert(games[0]?.competitionName === 'Premier League', 'run game has its competition');
  assert(
    games[0]?.homeGoals === first?.homeGoals && games[0]?.awayGoals === first?.awayGoals,
    'run game has the match score',
  );
  assert(listRunGames(db, []).length === 0, 'no runs means no games');

  console.log('content query smoke passed');
} finally {
  db.close();
}
