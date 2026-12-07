import { Typography } from '@mui/material';
import { missingSpans, trackRuns } from '../utils/trackRuns.js';

const W = 800;
const H = 260;
const PAD = { left: 44, right: 12, top: 12, bottom: 26 };

const PLAYERS = [
  { key: 'p1', label: 'P1', color: '#4dd0e1' },
  { key: 'p2', label: 'P2', color: '#ffb74d' },
];

// Distinct by shape as well as color: MERGED is thick, PREDICTED is dashed.
const RUN_STYLE = {
  SPLIT: { width: 2 },
  MERGED: { width: 5 },
  PREDICTED: { width: 2, dash: '6 4' },
};

/**
 * Both tips' y over time. y is plotted the way the image has it: smaller y is
 * HIGHER on the chart, because that is the winning thumb. Optionally draws the
 * pin line on the same scale.
 */
export default function TrackChart({ rows, pinLine }) {
  if (!rows || rows.length === 0) return <Typography>No track data.</Typography>;

  const tMin = rows[0].seconds;
  const tMax = rows[rows.length - 1].seconds;
  const ys = rows.flatMap((r) => [r.p1.y, r.p2.y]).filter((y) => y !== null);
  if (pinLine != null) ys.push(pinLine);
  const yMin = Math.min(...ys) - 8;
  const yMax = Math.max(...ys) + 8;

  const sx = (t) => PAD.left + ((t - tMin) / (tMax - tMin || 1)) * (W - PAD.left - PAD.right);
  const sy = (y) => PAD.top + ((y - yMin) / (yMax - yMin || 1)) * (H - PAD.top - PAD.bottom);
  const plotTop = PAD.top;
  const plotHeight = H - PAD.top - PAD.bottom;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Thumb tip height over time"
           style={{ width: '100%', minWidth: 480 }} data-testid="track-chart">
        {/* MISSING stretches: a shaded band, since there is no line to draw. */}
        {PLAYERS.flatMap((p, i) =>
          missingSpans(rows, p.key).map((s) => (
            <rect key={`${p.key}-${s.from}`} x={sx(s.from)} width={Math.max(sx(s.to) - sx(s.from), 2)}
                  y={plotTop + (i * plotHeight) / 2} height={plotHeight / 2}
                  fill={p.color} opacity={0.15} data-testid={`missing-${p.key}`} />
          ))
        )}

        {pinLine != null && (
          <line x1={PAD.left} x2={W - PAD.right} y1={sy(pinLine)} y2={sy(pinLine)}
                stroke="#e57373" strokeDasharray="2 4" />
        )}

        {PLAYERS.map((p) =>
          trackRuns(rows, p.key).map((run, i) => {
            const style = RUN_STYLE[run.src];
            if (run.points.length === 1) {
              const [pt] = run.points;
              return <circle key={`${p.key}-${i}`} cx={sx(pt.t)} cy={sy(pt.y)} r={style.width} fill={p.color} />;
            }
            return (
              <polyline key={`${p.key}-${i}`} data-src={run.src}
                        points={run.points.map((pt) => `${sx(pt.t)},${sy(pt.y)}`).join(' ')}
                        fill="none" stroke={p.color} strokeWidth={style.width}
                        strokeDasharray={style.dash} strokeLinejoin="round" />
            );
          })
        )}

        <text x={PAD.left - 6} y={sy(yMin) + 10} textAnchor="end" fontSize="11" fill="currentColor">{Math.round(yMin)}</text>
        <text x={PAD.left - 6} y={sy(yMax)} textAnchor="end" fontSize="11" fill="currentColor">{Math.round(yMax)}</text>
        <text x={PAD.left} y={H - 8} fontSize="11" fill="currentColor">{tMin.toFixed(1)}s</text>
        <text x={W - PAD.right} y={H - 8} textAnchor="end" fontSize="11" fill="currentColor">{tMax.toFixed(1)}s</text>
      </svg>

      <Legend />
    </div>
  );
}

function Legend() {
  const items = [
    ['SPLIT', 'Split'],
    ['MERGED', 'Merged (thick)'],
    ['PREDICTED', 'Predicted (dashed)'],
  ];
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, marginTop: 4 }}>
      {PLAYERS.map((p) => <span key={p.key} style={{ color: p.color }}>● {p.label}</span>)}
      {items.map(([src, text]) => (
        <span key={src} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <svg width="28" height="10" aria-hidden="true">
            <line x1="0" x2="28" y1="5" y2="5" stroke="currentColor"
                  strokeWidth={RUN_STYLE[src].width} strokeDasharray={RUN_STYLE[src].dash} />
          </svg>
          {text}
        </span>
      ))}
      <span>▒ Missing or covered by a pin (shaded)</span>
    </div>
  );
}