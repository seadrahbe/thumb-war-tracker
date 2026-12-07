import { useRef, useState } from 'react';
import CentroidMarker from './CentroidMarker.jsx';

const SEED_COLORS = { p1: '#4dd0e1', p2: '#ffb74d' };

/**
 * A transparent SVG laid over a frame, drawing the centroid dot, the seed
 * markers, the tip-preview dots, the pin line and -- when interactive -- the draggable crop
 * rectangle.
 *
 * The viewBox is the frame's pixel dimensions, so the coordinates the
 * algorithm produced are used verbatim, with no scaling math, and everything
 * stays aligned however CSS sizes the image. Seeds and the pin line are in
 * full-frame coordinates too, like the crop, so they survive a change to the
 * decode scale.
 *
 * Pointer events (rather than mouse events) are used so the drag works with a
 * trackpad, a mouse, or a touchscreen through one code path.
 *
 * Two modes share the surface. Normally a drag draws the crop. When
 * onSeedPick is given, a click picks a seed point instead and no crop drag
 * starts, so the two gestures cannot be confused.
 */
export default function FrameOverlay({
  width,
  height,
  centroid,
  roi,
  onRoiChange,
  interactive = false,
  seeds,
  tips,
  pinLine,
  onSeedPick,
}) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null);

  const picking = Boolean(onSeedPick);
  const active = interactive || picking;

  /** Converts a pointer event into integer image-pixel coordinates. */
  const toImagePoint = (event) => {
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const y = ((event.clientY - rect.top) / rect.height) * height;
    // Clamped, so dragging past the edge selects up to the edge rather than
    // producing an out-of-bounds rectangle.
    return {
      x: Math.round(Math.min(Math.max(x, 0), width)),
      y: Math.round(Math.min(Math.max(y, 0), height)),
    };
  };

  const handlePointerDown = (event) => {
    if (!active) return;
    if (picking) {
      // Clamped to the last pixel, since the frame's right and bottom edges
      // are one past it.
      const p = toImagePoint(event);
      onSeedPick({ x: Math.min(p.x, width - 1), y: Math.min(p.y, height - 1) });
      return;
    }
    // Capture the pointer so moves keep arriving if the cursor leaves the
    // image mid-drag.
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = toImagePoint(event);
    setDrag({ start, current: start });
  };

  const handlePointerMove = (event) => {
    if (!interactive || picking || !drag) return;
    setDrag((d) => ({ ...d, current: toImagePoint(event) }));
  };

  const handlePointerUp = () => {
    if (!interactive || picking || !drag) return;
    const rect = rectFromDrag(drag);
    setDrag(null);

    // A click rather than a drag clears the region instead of selecting a
    // useless sliver.
    onRoiChange(rect.width < 4 || rect.height < 4 ? null : rect);
  };

  const shown = drag ? rectFromDrag(drag) : roi;
  // Marker sizes are in frame pixels, so scale them to the frame or they
  // would vanish on a large video.
  const unit = Math.max(width, height) / 60;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      data-testid={picking ? 'seed-surface' : interactive ? 'crop-surface' : undefined}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        cursor: active ? 'crosshair' : 'default',
        touchAction: 'none',
        pointerEvents: active ? 'auto' : 'none',
      }}
    >
      {shown && (
        <>
          {/* Dim everything outside the region so the search area reads at a glance. */}
          <path
            d={maskPath(shown, width, height)}
            fillRule="evenodd"
            fill="rgba(5, 7, 10, 0.6)"
          />
          <rect
            x={shown.x}
            y={shown.y}
            width={shown.width}
            height={shown.height}
            fill="none"
            stroke="#4dd0e1"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
      {pinLine != null && (
        <line
          x1={0}
          x2={width}
          y1={pinLine}
          y2={pinLine}
          stroke="#e57373"
          strokeWidth={1.5}
          strokeDasharray="3 5"
          vectorEffect="non-scaling-stroke"
          data-testid="pin-line"
        />
      )}
      {['p1', 'p2'].map(
        (key) =>
          seeds?.[key] && (
            <SeedMarker
              key={key}
              label={key.toUpperCase()}
              point={seeds[key]}
              color={SEED_COLORS[key]}
              unit={unit}
            />
          )
      )}
      {/* Tip preview: a filled dot per thumb the tracker found. A covered
          (not found) thumb gets no dot. */}
      {['p1', 'p2'].map(
        (key) =>
          tips?.[key]?.found && (
            <circle
              key={key}
              data-testid={`tip-${key}`}
              cx={tips[key].x}
              cy={tips[key].y}
              r={unit * 0.6}
              fill={SEED_COLORS[key]}
              stroke="#fff"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          )
      )}
      <CentroidMarker centroid={centroid} />
    </svg>
  );
}

/** A crosshair at the seed with the player's label beside it. */
function SeedMarker({ label, point, color, unit }) {
  const { x, y } = point;
  return (
    <g data-testid={`seed-${label.toLowerCase()}`} stroke={color} fill={color}>
      <circle cx={x} cy={y} r={unit * 0.5} fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <line x1={x - unit} x2={x + unit} y1={y} y2={y} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <line x1={x} x2={x} y1={y - unit} y2={y + unit} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <text x={x + unit * 1.2} y={y - unit * 0.6} fontSize={unit * 1.2} stroke="none" fontWeight="bold">
        {label}
      </text>
    </g>
  );
}

/** Normalizes a drag into a positive-width rectangle, whatever direction it went. */
function rectFromDrag({ start, current }) {
  return {
    x: Math.min(start.x, current.x),
    y: Math.min(start.y, current.y),
    width: Math.abs(current.x - start.x),
    height: Math.abs(current.y - start.y),
  };
}

/**
 * A path covering the whole frame with the region punched out of it. Two
 * subpaths plus fillRule="evenodd" gives the hole.
 */
function maskPath(rect, width, height) {
  return [
    `M0 0 H${width} V${height} H0 Z`,
    `M${rect.x} ${rect.y} H${rect.x + rect.width} V${rect.y + rect.height} H${rect.x} Z`,
  ].join(' ');
}