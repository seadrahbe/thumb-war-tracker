import assert from 'node:assert/strict';
import { formatVerdict, summarize } from '../src/utils/verdict.js';

/** Rows 1/30 s apart with the given states. */
function rows(...states) {
  return states.map((state, i) => ({ seconds: Number((i / 30).toFixed(3)), state }));
}
const times = (n, state) => Array(n).fill(state);

describe('summarize', () => {
  it("reads a full-count win and measures the pin back to its start", () => {
    const s = summarize(rows('NEUTRAL', ...times(90, 'P2_PINNING'), 'P2_WINS', 'P2_WINS'));
    assert.equal(s.winner, 'P2');
    assert.equal(s.endedMidPin, false);
    assert.equal(s.winSeconds, Number((91 / 30).toFixed(3)));
    assert.ok(Math.abs(s.pinnedSeconds - 3) < 0.01);
  });

  it('reads a win on the last row only as the clip ending mid-pin', () => {
    const s = summarize(rows(...times(10, 'NEUTRAL'), ...times(30, 'P1_PINNING'), 'P1_WINS'));
    assert.equal(s.winner, 'P1');
    assert.equal(s.endedMidPin, true);
    assert.ok(Math.abs(s.pinnedSeconds - 30 / 30) < 0.01);
  });

  it("bridges the pinner's LEADING blips when the clip ended mid-pin, as on p2_win.mov", () => {
    const s = summarize(rows(
      'P2_LEADING',
      ...times(8, 'P2_PINNING'), 'P2_LEADING',
      ...times(9, 'P2_PINNING'), 'P2_LEADING',
      ...times(3, 'P2_PINNING'), 'P2_LEADING', 'P2_WINS',
    ));
    assert.equal(s.winner, 'P2');
    assert.equal(s.endedMidPin, true);
    // From the first PINNING row (index 1), not the LEADING one before it.
    assert.ok(Math.abs(s.pinnedSeconds - 23 / 30) < 0.01);
  });

  it('makes no winner up: without a WINS row there is none', () => {
    assert.equal(summarize(rows(...times(30, 'P1_PINNING'))).winner, null);
    assert.equal(summarize(rows(...times(20, 'P1_LEADING'))).winner, null);
    assert.equal(summarize([]).winner, null);
  });
});

describe('formatVerdict', () => {
  it('says how the game was won', () => {
    assert.equal(formatVerdict({ winner: null }), 'No winner');
    assert.equal(
      formatVerdict({ winner: 'P2', winSeconds: 8.2, pinnedSeconds: 3, endedMidPin: false }),
      'P2 wins at 8.20s (pinned 3.0s)');
    assert.equal(
      formatVerdict({ winner: 'P2', winSeconds: 10.98, pinnedSeconds: 2.47, endedMidPin: true }),
      'P2 wins: still pinning when the video ended at 10.98s (pinned 2.5s)');
  });
});
