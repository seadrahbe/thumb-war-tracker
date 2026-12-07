/**
 * Splits one player's track into runs of consecutive rows with the same src,
 * so each run can be drawn in its own style. A run after the first starts at
 * the previous run's last point, so the line has no visible seams. MISSING
 * rows have no position: they break the line, and are reported separately by
 * missingSpans.
 */
export function trackRuns(rows, player) {
  const runs = [];
  let current = null;
  let prev = null;
  for (const row of rows) {
    const tip = row[player];
    if (tip.src === 'MISSING') {
      current = null;
      prev = null;
      continue;
    }
    const point = { t: row.seconds, y: tip.y };
    if (!current || current.src !== tip.src) {
      current = { src: tip.src, points: prev ? [prev] : [] };
      runs.push(current);
    }
    current.points.push(point);
    prev = point;
  }
  return runs;
}

/** Time spans where this player's tip was MISSING: [{ from, to }] in seconds. */
export function missingSpans(rows, player) {
  const spans = [];
  let from = null;
  for (const row of rows) {
    const missing = row[player].src === 'MISSING';
    if (missing && from === null) from = row.seconds;
    if (!missing && from !== null) {
      spans.push({ from, to: row.seconds });
      from = null;
    }
  }
  if (from !== null) spans.push({ from, to: rows[rows.length - 1].seconds });
  return spans;
}