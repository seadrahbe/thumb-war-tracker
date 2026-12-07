import assert from 'node:assert/strict';
import { missingSpans, trackRuns } from '../src/utils/trackRuns.js';

const row = (seconds, src, y = 100) => ({
  seconds,
  p1: src === 'MISSING' ? { x: null, y: null, src } : { x: 1, y, src },
  p2: { x: 1, y: 50, src: 'SPLIT' },
});

describe('trackRuns', () => {
  it('splits on src changes and joins runs without a seam', () => {
    const runs = trackRuns([row(0, 'SPLIT'), row(1, 'SPLIT'), row(2, 'MERGED'), row(3, 'MERGED')], 'p1');
    assert.deepEqual(runs.map((r) => r.src), ['SPLIT', 'MERGED']);
    assert.equal(runs[1].points.length, 3);          // starts at the previous run's last point
    assert.equal(runs[1].points[0].t, 1);
  });

  it('breaks the line at MISSING rows instead of bridging them', () => {
    const runs = trackRuns([row(0, 'SPLIT'), row(1, 'MISSING'), row(2, 'SPLIT')], 'p1');
    assert.equal(runs.length, 2);
    assert.equal(runs[1].points.length, 1);          // no seam across the gap
  });
});

describe('missingSpans', () => {
  it('reports each MISSING stretch, including one at the end', () => {
    const rows = [row(0, 'SPLIT'), row(1, 'MISSING'), row(2, 'MISSING'), row(3, 'SPLIT'), row(4, 'MISSING')];
    assert.deepEqual(missingSpans(rows, 'p1'), [{ from: 1, to: 3 }, { from: 4, to: 4 }]);
  });
});