/**
 * Lineup unit tests: kit paint, pitch labels, grid and formation parsing. No database.
 * Usage: npm run content:lineup-smoke
 */
import { parseFormationLines } from '../../src/lineup/formation';
import { parseGrid } from '../../src/lineup/parse-grid';
import { markerPaintForSlot } from '../../src/lineup/kit-paint';
import { pitchLabelLayout, pitchLabelsForMatch } from '../../src/lineup/pitch-label';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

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

console.log('content lineup smoke passed');
