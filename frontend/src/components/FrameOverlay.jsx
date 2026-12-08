import { useRef } from 'react';

const SEED_COLORS = { p1: '#4dd0e1', p2: '#ffb74d' };

/**
 * A transparent SVG laid over a frame, drawing the seed markers, the
 * tip-preview dots and the pin line.
 *
 * The viewBox is the frame's pixel dimensions, so the coordinates the
 * algorithm produced are used verbatim, with no scaling math, and everything
 * stays aligned however CSS sizes the image. Seeds and the pin line are in
 * full-frame coordinates too, so they survive a change to the decode scale.
 *
 * The overlay only takes clicks while onSeedPick is given: then a click picks
 * a seed point. Otherwise it lets every pointer event through to the page.
 * Pointer events (rather than mouse events) are used so picking works with a
 * trackpad, a mouse, or a touchscreen through one code path.
 */
export default function FrameOverlay({ width, height, seeds, tips, pinLine, onSeedPick }) {
  const svgRef = useRef(null);
  const picking = Boolean(onSeedPick);

  /** Converts a pointer event into integer image-pixel coordinates inside the frame. */
  const toImagePoint = (event) => {
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const y = ((event.clientY - rect.top) / rect.height) * height;
    // Clamped to the last pixel, since the frame's right and bottom edges are
    // one past it.
    return {
      x: Math.round(Math.min(Math.max(x, 0), width - 1)),
      y: Math.round(Math.min(Math.max(y, 0), height - 1)),
    };
  };

  const handlePointerDown = (event) => {
    if (picking) onSeedPick(toImagePoint(event));
  };

  // Marker sizes are in frame pixels, so scale them to the frame or they
  // would vanish on a large video.
  const unit = Math.max(width, height) / 60;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      onPointerDown={handlePointerDown}
      data-testid={picking ? 'seed-surface' : undefined}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        cursor: picking ? 'crosshair' : 'default',
        touchAction: picking ? 'none' : 'auto',
        pointerEvents: picking ? 'auto' : 'none',
      }}
    >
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
