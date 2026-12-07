/**
 * Derives the verdict from the state column.
 * The win is the first P1_WINS / P2_WINS row. The pin length is measured back
 * to the start of the unbroken run of PINNING rows that led to it.
 */
export function summarize(rows) {
  const winIdx = rows.findIndex((r) => r.state === 'P1_WINS' || r.state === 'P2_WINS');
  if (winIdx === -1) return { winner: null };

  const winner = rows[winIdx].state.startsWith('P1') ? 'P1' : 'P2';
  const pinning = `${winner}_PINNING`;
  let start = winIdx;
  while (start > 0 && rows[start - 1].state === pinning) start--;

  const winSeconds = rows[winIdx].seconds;
  return { winner, winSeconds, pinnedSeconds: winSeconds - rows[start].seconds };
}

export function formatVerdict(summary) {
  if (!summary.winner) return 'No winner';
  return `${summary.winner} wins at ${summary.winSeconds.toFixed(2)}s ` +
         `(pinned ${summary.pinnedSeconds.toFixed(1)}s)`;
}