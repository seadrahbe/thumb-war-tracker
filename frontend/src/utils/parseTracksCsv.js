const HEADER = ['seconds', 'p1x', 'p1y', 'p1src', 'p2x', 'p2y', 'p2src', 'state'];
const SOURCES = new Set(['SPLIT', 'MERGED', 'PREDICTED', 'MISSING']);
const STATES = new Set([
  'NEUTRAL', 'P1_LEADING', 'P2_LEADING', 'P1_PINNING', 'P2_PINNING', 'P1_WINS', 'P2_WINS',
]);

/**
 * Parses the frozen 3.1 CSV:
 *   seconds,p1x,p1y,p1src,p2x,p2y,p2src,state
 * Returns [{ seconds, p1: {x, y, src}, p2: {x, y, src}, state }].
 * A MISSING tip has x and y of null (the file's -1,-1), so a chart can leave a gap.
 */
export function parseTracksCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) throw new Error('CSV is empty');

  const header = lines[0].split(',').map((s) => s.trim());
  if (header.join(',') !== HEADER.join(',')) {
    throw new Error(`Unexpected CSV header: ${lines[0]}`);
  }
  return lines.slice(1).map((line, i) => parseRow(line, i + 2));
}

function parseRow(line, lineNo) {
  const c = line.split(',').map((s) => s.trim());
  if (c.length !== HEADER.length) {
    throw new Error(`Line ${lineNo}: expected ${HEADER.length} columns, got ${c.length}`);
  }
  const [sec, p1x, p1y, p1src, p2x, p2y, p2src, state] = c;

  const seconds = Number(sec);
  if (!Number.isFinite(seconds)) throw new Error(`Line ${lineNo}: bad seconds "${sec}"`);
  if (!STATES.has(state)) throw new Error(`Line ${lineNo}: unknown state "${state}"`);

  return {
    seconds,
    p1: tip(p1x, p1y, p1src, lineNo),
    p2: tip(p2x, p2y, p2src, lineNo),
    state,
  };
}

function tip(x, y, src, lineNo) {
  if (!SOURCES.has(src)) throw new Error(`Line ${lineNo}: unknown source "${src}"`);
  if (src === 'MISSING') return { x: null, y: null, src };
  const nx = Number(x);
  const ny = Number(y);
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) {
    throw new Error(`Line ${lineNo}: bad position "${x},${y}"`);
  }
  return { x: nx, y: ny, src };
}