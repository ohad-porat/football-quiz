/**
 * Lineup read + placement smoke against the shipped slice.
 * Usage: npm run content:lineup-smoke
 */
import { CONTENT_DB_PATH } from './paths';
import { openContentDb } from './db';
import { parseFormationLines } from '../../src/lineup/formation';
import { parseGrid } from '../../src/lineup/parse-grid';
import { placeMatchLineups } from '../../src/lineup/place';
import { markerPaintForSlot } from '../../src/lineup/kit-paint';
import { pitchLabelLayout, pitchLabelsForMatch } from '../../src/lineup/pitch-label';
import { getMatchLineups, listMatches } from './node-repository';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const db = openContentDb(CONTENT_DB_PATH);

try {
  const kits = {
    playerPrimary: 'd00027',
    playerBorder: 'ffffff',
    gkPrimary: 'e9ff43',
    gkBorder: null,
  };

  const outfield = markerPaintForSlot(2, kits);
  assert(outfield.fill === '#d00027', 'outfield fill uses player primary');
  assert(outfield.border === '#ffffff', 'outfield border uses player border');

  const keeper = markerPaintForSlot(1, kits);
  assert(keeper.fill === '#d00027', 'keeper fill uses the team kit primary');
  assert(keeper.border === '#ffffff', 'keeper border uses the team kit border');

  const missingPrimary = markerPaintForSlot(2, {
    playerPrimary: null,
    playerBorder: 'ffffff',
    gkPrimary: 'e9ff43',
    gkBorder: '000000',
  });
  assert(missingPrimary.fill === '#F2F0E4', 'missing outfield primary uses cream');
  assert(missingPrimary.border === '#10231A', 'missing outfield primary uses ink border');

  const missingKeeperKit = markerPaintForSlot(1, {
    playerPrimary: null,
    playerBorder: 'ffffff',
    gkPrimary: 'e9ff43',
    gkBorder: '000000',
  });
  assert(missingKeeperKit.fill === '#F2F0E4', 'missing team kit primary creams the keeper too');

  const keeperIgnoresGkKit = markerPaintForSlot(1, {
    playerPrimary: 'd00027',
    playerBorder: 'ffffff',
    gkPrimary: null,
    gkBorder: '000000',
  });
  assert(
    keeperIgnoresGkKit.fill === '#d00027',
    'missing keeper kit still paints the keeper with the team kit',
  );

  const matches = listMatches(db);
  assert(matches.length === 15, 'slice still has 15 matches');

  for (const match of matches) {
    const lineups = getMatchLineups(db, match.id);
    assert(lineups !== null, `match ${match.id} has lineups`);
    assert(lineups.home.players.length === 11, `match ${match.id} home has 11`);
    assert(lineups.away.players.length === 11, `match ${match.id} away has 11`);
    assert(
      lineups.home.players.every((player, index) => player.sortOrder === index),
      `match ${match.id} home ordered by sortOrder`,
    );
  }

  const first = getMatchLineups(db, 1);
  assert(first !== null, 'match 1 lineups exist');
  assert(first.home.clubName === 'Chelsea', 'match 1 home is Chelsea');
  assert(first.away.clubName === 'Manchester City', 'match 1 away is Manchester City');
  assert(first.home.formation === '4-2-3-1', 'Chelsea formation');
  assert(first.away.formation === '3-2-4-1', 'City formation');
  assert(first.home.players[0]?.grid === '1:1', 'Chelsea keeper grid');
  assert(first.away.players[0]?.grid === '1:1', 'City keeper grid');
  assert(first.home.players[0]?.displayName === 'Robert Sánchez', 'Chelsea keeper name');
  assert(first.home.players[0]?.pitchName === 'Sánchez', 'Chelsea keeper pitch name');
  assert(
    first.home.players.every((player) => player.pitchName.trim().length > 0) &&
      first.away.players.every((player) => player.pitchName.trim().length > 0),
    'match 1 pitch names present',
  );
  assert(
    Boolean(first.home.kits.playerPrimary && first.away.kits.playerPrimary),
    'match 1 outfield primaries present',
  );
  assert(
    first.home.kits.playerPrimary !== first.away.kits.playerPrimary,
    'Chelsea and City outfield primaries differ',
  );
  assert(
    Boolean(first.home.kits.gkPrimary && first.away.kits.gkPrimary),
    'match 1 keeper primaries present',
  );

  const unitedLiverpool = getMatchLineups(db, 2);
  assert(unitedLiverpool !== null, 'match 2 lineups exist');
  assert(unitedLiverpool.home.clubName === 'Manchester United', 'match 2 home is Manchester United');
  assert(unitedLiverpool.away.clubName === 'Liverpool', 'match 2 away is Liverpool');
  assert(
    unitedLiverpool.home.kits.playerPrimary === 'da291c',
    'United wore red at home vs Liverpool',
  );
  assert(
    unitedLiverpool.away.kits.playerPrimary === 'f7f4ea',
    'Liverpool wore the cream third kit at Old Trafford',
  );
  assert(
    unitedLiverpool.away.kits.gkPrimary === '22a34a',
    'Liverpool keeper wore green at Old Trafford',
  );

  const spursArsenal = getMatchLineups(db, 3);
  assert(spursArsenal !== null, 'match 3 lineups exist');
  assert(spursArsenal.home.kits.playerPrimary === 'ffffff', 'Spurs wore white vs Arsenal');
  assert(
    spursArsenal.away.kits.playerPrimary === '111111',
    'Arsenal wore black at Tottenham',
  );
  assert(spursArsenal.home.kits.gkPrimary === 'f5d000', 'Spurs keeper wore yellow vs Arsenal');
  assert(spursArsenal.away.kits.gkPrimary === 'e85aad', 'Arsenal keeper wore pink at Tottenham');

  const labels = pitchLabelsForMatch([
    { playerId: 1, displayName: 'Thierry Henry', pitchName: 'Henry' },
    { playerId: 2, displayName: 'Charlie Henry', pitchName: 'Henry' },
    { playerId: 3, displayName: 'Bukayo Saka', pitchName: 'Saka' },
  ]);
  assert(labels.get(1) === 'T. Henry', 'collision uses first initial');
  assert(labels.get(2) === 'C. Henry', 'second collision uses first initial');
  assert(labels.get(3) === 'Saka', 'unique surname stays short');

  const hyphenated = pitchLabelLayout('Alexander-Arnold');
  assert(hyphenated.lines === 2 && !hyphenated.shrinkToFit, 'hyphenated name wraps');
  const spaced = pitchLabelLayout('Mac Allister');
  assert(spaced.lines === 2 && !spaced.shrinkToFit, 'spaced name wraps');
  const single = pitchLabelLayout('Gravenberch');
  assert(single.lines === 1 && single.shrinkToFit, 'single word shrinks on one line');

  assert(getMatchLineups(db, 9999) === null, 'missing match returns null');

  assert(parseGrid('2:4')?.row === 2 && parseGrid('2:4')?.col === 4, 'parse 2:4');
  assert(parseGrid('1:1')?.row === 1, 'parse 1:1');
  assert(parseGrid(null) === null, 'null grid');
  assert(parseGrid('') === null, 'empty grid');
  assert(parseGrid('2') === null, 'missing colon');
  assert(parseGrid('a:b') === null, 'non-numeric grid');
  assert(parseGrid('0:1') === null, 'row must be >= 1');

  assert(
    parseFormationLines('4-2-3-1').join('-') === '4-2-3-1',
    'parse 4-2-3-1',
  );
  assert(parseFormationLines('4-3-3').join('-') === '4-3-3', 'parse 4-3-3');
  assert(parseFormationLines('3-2-4-1').join('-') === '3-2-4-1', 'parse 3-2-4-1');
  assert(parseFormationLines(null).join('-') === '4-4-2', 'null formation defaults');
  assert(parseFormationLines('4-4').join('-') === '4-4-2', 'short formation defaults');
  assert(parseFormationLines('abc').join('-') === '4-4-2', 'invalid formation defaults');

  const placed = placeMatchLineups(first);
  assert(placed.home.length === 11 && placed.away.length === 11, '22 placed slots');
  assert(placed.home.every((slot) => slot.source === 'grid'), 'Chelsea uses grid');
  assert(placed.away.every((slot) => slot.source === 'grid'), 'City uses grid');

  const homeKeeper = placed.home.find((slot) => slot.row === 1);
  const awayKeeper = placed.away.find((slot) => slot.row === 1);
  assert(homeKeeper !== undefined && homeKeeper.y > 0.5, 'home keeper in bottom half');
  assert(awayKeeper !== undefined && awayKeeper.y < 0.5, 'away keeper in top half');
  assert(
    homeKeeper !== undefined && Math.abs(homeKeeper.x - 0.5) < 0.001,
    'home keeper is centered',
  );
  assert(
    awayKeeper !== undefined && Math.abs(awayKeeper.x - 0.5) < 0.001,
    'away keeper is centered',
  );

  const homeStriker = placed.home.find((slot) => slot.displayName === 'Nicolas Jackson');
  const awayStriker = placed.away.find((slot) => slot.displayName === 'Erling Haaland');
  assert(
    homeStriker !== undefined && Math.abs(homeStriker.x - 0.5) < 0.001,
    'lone home striker is centered',
  );
  assert(
    awayStriker !== undefined && Math.abs(awayStriker.x - 0.5) < 0.001,
    'lone away striker is centered',
  );

  const homePivot = placed.home.filter((slot) => slot.row === 3);
  assert(homePivot.length === 2, 'Chelsea double pivot');
  const pivotXs = homePivot.map((slot) => slot.x).sort((a, b) => a - b);
  assert(
    pivotXs[0] !== undefined &&
      pivotXs[1] !== undefined &&
      pivotXs[0] > 0.3 &&
      pivotXs[1] < 0.7,
    'two-player pivot sits in the center, not on the touchlines',
  );

  const homeThree = placed.home.filter((slot) => slot.row === 4);
  const homeFour = placed.home.filter((slot) => slot.row === 2);
  assert(homeThree.length === 3, 'Chelsea attacking three');
  assert(homeFour.length === 4, 'Chelsea back four');
  const threeMin = Math.min(...homeThree.map((slot) => slot.x));
  const threeMax = Math.max(...homeThree.map((slot) => slot.x));
  const fourMin = Math.min(...homeFour.map((slot) => slot.x));
  const fourMax = Math.max(...homeFour.map((slot) => slot.x));
  assert(threeMin > fourMin && threeMax < fourMax, 'three-player row sits inside the back four');
  assert(
    Math.abs((threeMin + threeMax) / 2 - 0.5) < 0.001,
    'three-player row is centered',
  );
  assert(Math.abs(fourMin - 0.1) < 0.001 && Math.abs(fourMax - 0.9) < 0.001, 'four-player row spans the pitch');

  const cityHold = getMatchLineups(db, 11);
  assert(cityHold !== null, 'match 11 lineups exist');
  const cityHoldPlaced = placeMatchLineups(cityHold);
  const holding = cityHoldPlaced.home.find((slot) => slot.displayName === 'Nicolás González');
  assert(
    holding !== undefined && Math.abs(holding.x - 0.5) < 0.001,
    'one-player holding row is centered',
  );

  const fiveRow = {
    ...first,
    home: {
      ...first.home,
      players: first.home.players.map((player, index) => {
        const grids = [
          '1:1',
          '2:1',
          '2:2',
          '2:3',
          '2:4',
          '2:5',
          '3:1',
          '3:2',
          '3:3',
          '4:1',
          '4:2',
        ];
        return { ...player, grid: grids[index] ?? player.grid };
      }),
    },
  };
  const fivePlaced = placeMatchLineups(fiveRow);
  const five = fivePlaced.home.filter((slot) => slot.row === 2);
  assert(five.length === 5, 'synthetic five-player row');
  const fiveXs = five.map((slot) => slot.x).sort((a, b) => a - b);
  assert(
    fiveXs[0] !== undefined &&
      fiveXs[4] !== undefined &&
      Math.abs(fiveXs[0] - 0.1) < 0.001 &&
      Math.abs(fiveXs[4] - 0.9) < 0.001,
    'five-player row spans the pitch',
  );
  const fiveBackFour = fivePlaced.home.filter((slot) => slot.row === 1);
  assert(fiveBackFour.length === 1, 'synthetic keeper row stays one player');
  const fiveMid = fivePlaced.home.filter((slot) => slot.row === 3);
  assert(fiveMid.length === 3, 'synthetic three-player row beside a five');
  assert(
    Math.min(...fiveMid.map((slot) => slot.x)) > 0.1 &&
      Math.max(...fiveMid.map((slot) => slot.x)) < 0.9,
    'narrower row centers inside a five-player width',
  );

  const homeLeft = placed.home.find((slot) => slot.displayName === 'Marc Cucurella');
  const homeRight = placed.home.find((slot) => slot.displayName === 'Malo Gusto');
  assert(homeLeft !== undefined && homeRight !== undefined, 'Chelsea full-backs present');
  assert(homeLeft.x < homeRight.x, 'home left-back is screen-left of home right-back');

  const awayLeft = placed.away.find((slot) => slot.displayName === 'Joško Gvardiol');
  const awayRight = placed.away.find((slot) => slot.displayName === 'Manuel Akanji');
  assert(awayLeft !== undefined && awayRight !== undefined, 'City wide defenders present');
  assert(awayLeft.x > awayRight.x, 'away left-back is screen-right of away right-back');
  assert(homeLeft.x < 0.5 && awayLeft.x > 0.5, 'left-backs sit on opposite screen sides');

  const missingGridHome = {
    ...first,
    home: {
      ...first.home,
      players: first.home.players.map((player, index) =>
        index === 3 ? { ...player, grid: null } : player,
      ),
    },
  };
  const fallbackPlaced = placeMatchLineups(missingGridHome);
  assert(
    fallbackPlaced.home.every((slot) => slot.source === 'formation'),
    'one missing home grid falls the whole home side back to formation',
  );
  assert(
    fallbackPlaced.away.every((slot) => slot.source === 'grid'),
    'away stays on the grid path',
  );
  const fallbackKeeper = fallbackPlaced.home.find((slot) => slot.sortOrder === 0);
  assert(fallbackKeeper !== undefined && fallbackKeeper.row === 1, 'fallback keeper row 1');
  assert(
    Math.abs((fallbackKeeper?.x ?? 0) - 0.5) < 0.001,
    'fallback keeper is centered',
  );
  const fallbackPivot = fallbackPlaced.home.filter((slot) => slot.row === 3);
  assert(fallbackPivot.length === 2, 'fallback double pivot');
  assert(
    Math.min(...fallbackPivot.map((slot) => slot.x)) > 0.3 &&
      Math.max(...fallbackPivot.map((slot) => slot.x)) < 0.7,
    'fallback two-player row sits in the center',
  );

  const invalidFormation = {
    ...missingGridHome,
    home: { ...missingGridHome.home, formation: 'nope' },
  };
  const defaulted = placeMatchLineups(invalidFormation);
  const defaultRows = new Set(defaulted.home.map((slot) => slot.row));
  assert(defaultRows.has(1) && defaultRows.has(4), 'invalid formation uses 4-4-2 rows');

  console.log('content lineup smoke passed');
} finally {
  db.close();
}
