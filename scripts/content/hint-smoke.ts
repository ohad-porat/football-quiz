/**
 * Hint selection unit tests. No database.
 * Usage: npm run content:hint-smoke
 */
import {
  applyHint,
  canHint,
  chipKind,
  chipSide,
  dismissChip,
  foundInspectMessage,
  hintLetter,
  tapPitchSlot,
} from '../../src/lineup/hint-session';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const found = new Set([1]);
const hinted = new Set([3]);

assert(hintLetter('Maguire') === 'M', 'hint letter is first pitch-name letter');
assert(hintLetter('  gabriel') === 'G', 'hint letter trims and uppercases');
assert(hintLetter('') === '', 'empty pitch name has no letter');

assert(
  foundInspectMessage({ displayName: 'Thierry Henry', shirtNumber: 14 }) ===
    '14 Thierry Henry',
  'found inspect uses number then display name',
);
assert(
  foundInspectMessage({ displayName: 'Thierry Henry', shirtNumber: null }) ===
    'Thierry Henry',
  'missing number shows display name alone',
);

const selectEmpty = tapPitchSlot({
  playerId: 2,
  foundIds: found,
  hintedIds: hinted,
  openId: null,
});
assert(selectEmpty.openId === 2, 'empty unhinted shirt opens');
assert(chipKind(2, found, hinted) === 'hint', 'empty unhinted shirt uses the Hint chip');

const moveSelect = tapPitchSlot({
  playerId: 4,
  foundIds: found,
  hintedIds: hinted,
  openId: 2,
});
assert(moveSelect.openId === 4, 'another empty shirt switches the open chip');

const clearSelect = tapPitchSlot({
  playerId: 2,
  foundIds: found,
  hintedIds: hinted,
  openId: 2,
});
assert(clearSelect.openId === null, 'tapping the selected shirt clears it');

const hintedTap = tapPitchSlot({
  playerId: 3,
  foundIds: found,
  hintedIds: hinted,
  openId: 2,
});
assert(hintedTap.openId === null, 'hinted empty shirt closes the open chip');
assert(chipKind(3, found, hinted) === null, 'hinted empty shirt has no chip');

const foundTap = tapPitchSlot({
  playerId: 1,
  foundIds: found,
  hintedIds: hinted,
  openId: 2,
});
assert(foundTap.openId === 1, 'found tap opens that shirt');
assert(chipKind(1, found, hinted) === 'inspect', 'found shirt uses the name chip');

const switchFound = tapPitchSlot({
  playerId: 2,
  foundIds: found,
  hintedIds: hinted,
  openId: 1,
});
assert(switchFound.openId === 2, 'empty shirt replaces a found-shirt chip');

assert(dismissChip() === null, 'dismiss closes the chip');
assert(canHint(2, found, hinted) === true, 'selected empty shirt can hint');
assert(canHint(null, found, hinted) === false, 'no selection cannot hint');
assert(canHint(1, found, hinted) === false, 'found shirt cannot hint');
assert(canHint(3, found, hinted) === false, 'already hinted shirt cannot hint');

const hintedNow = applyHint(2, hinted);
assert(hintedNow.openId === null, 'hint clears the open chip');
assert(hintedNow.hintedIds.has(2) && hintedNow.hintedIds.has(3), 'hint adds the selected id');

assert(
  chipSide({ slotX: 0.2, pitchWidth: 300, chipWidth: 56 }) === 'right',
  'chip stays right when it fits',
);
assert(
  chipSide({ slotX: 0.9, pitchWidth: 300, chipWidth: 56 }) === 'left',
  'chip flips left near the right edge',
);
assert(
  chipSide({ slotX: 0.5, pitchWidth: 0, chipWidth: 56 }) === 'right',
  'unknown pitch width keeps the default right side',
);

console.log('content hint smoke passed');
