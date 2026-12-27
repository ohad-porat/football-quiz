/**
 * Round-end unit tests. No database.
 * Usage: npm run content:finish-smoke
 */
import { canHint, chipKind, tapPitchSlot } from '../../src/lineup/hint-session';
import {
  finishCopy,
  roundHasEnded,
  roundIsComplete,
} from '../../src/lineup/round-end';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

assert(finishCopy('playing') === null, 'live round has no finish copy');
assert(finishCopy('complete') === 'Found all players', '22/22 copy');
assert(finishCopy('gave-up') === 'Gave up', 'give up copy');
assert(roundIsComplete('complete') === true, '22/22 is complete');
assert(roundIsComplete('gave-up') === false, 'give up is incomplete');
assert(roundIsComplete('playing') === false, 'live round is incomplete');
assert(roundHasEnded('playing') === false, 'playing has not ended');
assert(roundHasEnded('complete') === true, '22/22 has ended');
assert(roundHasEnded('gave-up') === true, 'give up has ended');

const found = new Set([1]);
const hinted = new Set([3]);

assert(chipKind(2, found, hinted, true) === 'inspect', 'missed shirt opens a name chip after finish');
assert(chipKind(3, found, hinted, true) === 'inspect', 'hinted missed shirt opens a name chip after finish');
assert(chipKind(1, found, hinted, true) === 'inspect', 'found shirt still opens a name chip after finish');
assert(canHint(2, found, hinted, true) === false, 'finish cannot hint');

const missTap = tapPitchSlot({
  playerId: 2,
  foundIds: found,
  hintedIds: hinted,
  openId: null,
  roundOver: true,
});
assert(missTap.openId === 2, 'finish tap opens the missed shirt');

const closeMiss = tapPitchSlot({
  playerId: 2,
  foundIds: found,
  hintedIds: hinted,
  openId: 2,
  roundOver: true,
});
assert(closeMiss.openId === null, 'tapping the open finished shirt closes the chip');

console.log('content finish smoke passed');
