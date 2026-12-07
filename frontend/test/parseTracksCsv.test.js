import assert from 'node:assert/strict';
import { parseTracksCsv } from '../src/utils/parseTracksCsv.js';
import { summarize, formatVerdict } from '../src/utils/verdict.js';

const HEAD = 'seconds,p1x,p1y,p1src,p2x,p2y,p2src,state';

describe('parseTracksCsv', () => {
  it('parses rows, including CRLF line endings', () => {
    const rows = parseTracksCsv(`${HEAD}\r\n0.000,302,94,SPLIT,328,89,SPLIT,NEUTRAL\r\n`);
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].p1, { x: 302, y: 94, src: 'SPLIT' });
    assert.equal(rows[0].state, 'NEUTRAL');
  });

  it('turns a MISSING tip into null coordinates', () => {
    const [row] = parseTracksCsv(`${HEAD}\n1.000,-1,-1,MISSING,320,90,MERGED,NEUTRAL`);
    assert.deepEqual(row.p1, { x: null, y: null, src: 'MISSING' });
  });

  it('rejects the old single-target format', () => {
    assert.throws(() => parseTracksCsv('seconds,x,y\n0.0,1,2'), /Unexpected CSV header/);
  });

  it('rejects unknown sources and states, naming the line', () => {
    assert.throws(() => parseTracksCsv(`${HEAD}\n0,1,2,GUESSED,3,4,SPLIT,NEUTRAL`), /Line 2/);
    assert.throws(() => parseTracksCsv(`${HEAD}\n0,1,2,SPLIT,3,4,SPLIT,WINNING`), /Line 2/);
  });
});

describe('summarize', () => {
  const row = (seconds, state) => ({ seconds, state });

  it('reports no winner when nobody wins', () => {
    const s = summarize([row(0, 'NEUTRAL'), row(1, 'P1_LEADING')]);
    assert.equal(formatVerdict(s), 'No winner');
  });

  it('measures the pin back to where the unbroken run began', () => {
    const rows = [
      row(9, 'P2_LEADING'),
      row(9.4, 'P2_PINNING'), row(10, 'P2_PINNING'), row(11, 'P2_PINNING'),
      row(12.4, 'P2_WINS'), row(12.5, 'P2_WINS'),
    ];
    assert.equal(formatVerdict(summarize(rows)), 'P2 wins at 12.40s (pinned 3.0s)');
  });

  it('ignores an earlier pin that was broken', () => {
    const rows = [
      row(1, 'P1_PINNING'), row(2, 'P1_LEADING'),   // broken
      row(5, 'P1_PINNING'), row(7, 'P1_WINS'),
    ];
    assert.equal(summarize(rows).pinnedSeconds, 2);
  });
});