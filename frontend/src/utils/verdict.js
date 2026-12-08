/**
 * Derives the verdict from the state column. The referee decides; this only
 * reads its decision: the first P1_WINS / P2_WINS row.
 *
 * The referee awards a win in two ways (ThumbWarReferee in the backend):
 *
 *  1. A pin held for the full count (3 seconds by default). Every row from
 *     then on is a WINS row, since the referee stops at the first win.
 *  2. The clip ended mid-pin (ThumbWarReferee.finish). Then the WINS state is
 *     on the last row only. That is how this tells the two apart, for the
 *     wording; a full-count win landing exactly on the last frame reads the
 *     same, and is also, truthfully, a pin still going when the video ended.
 *
 * The pin length is measured back to the start of the pin: the pinner's run
 * of PINNING rows. The tracker sometimes re-finds a pinned thumb for a frame
 * or two, and the referee then reports the pinner as merely LEADING; a LEADING
 * gap shorter than BLIP_SECONDS is bridged, so the pin is not cut short by it.
 * A longer gap is a pin that was really broken.
 */
export const BLIP_SECONDS = 0.5;

export function summarize(rows) {
  const winIdx = rows.findIndex((r) => r.state === 'P1_WINS' || r.state === 'P2_WINS');
  if (winIdx === -1) return { winner: null };

  const winner = rows[winIdx].state.startsWith('P1') ? 'P1' : 'P2';
  const pinning = `${winner}_PINNING`;
  const leading = `${winner}_LEADING`;

  // Walk back over PINNING rows, and over LEADING gaps shorter than a blip
  // that have PINNING before them.
  let start = winIdx;
  let i = winIdx - 1;
  while (i >= 0) {
    if (rows[i].state === pinning) {
      start = i;
      i--;
      continue;
    }
    if (rows[i].state !== leading) break;
    let j = i;
    while (j >= 0 && rows[j].state === leading) j--;
    const gapEnds = rows[start].seconds;
    if (j < 0 || rows[j].state !== pinning || gapEnds - rows[j].seconds > BLIP_SECONDS) break;
    i = j;
  }

  const winSeconds = rows[winIdx].seconds;
  return {
    winner,
    winSeconds,
    pinnedSeconds: winSeconds - rows[start].seconds,
    endedMidPin: winIdx === rows.length - 1,
  };
}

export function formatVerdict(summary) {
  if (!summary.winner) return 'No winner';
  if (summary.endedMidPin) {
    return `${summary.winner} wins: still pinning when the video ended at ` +
           `${summary.winSeconds.toFixed(2)}s (pinned ${summary.pinnedSeconds.toFixed(1)}s)`;
  }
  return `${summary.winner} wins at ${summary.winSeconds.toFixed(2)}s ` +
         `(pinned ${summary.pinnedSeconds.toFixed(1)}s)`;
}
