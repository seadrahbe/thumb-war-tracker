import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Slider,
  Stack,
  Typography,
} from '@mui/material';
import { fetchPreview, thumbnailUrl } from '../api.js';
import { analyzeFrame } from '../utils/pipeline.js';
import { parseGameSettings } from '../utils/gameSettings.js';
import { seedOrder } from '../utils/seedOrder.js';
import FrameOverlay from '../components/FrameOverlay.jsx';
import GameSettings from '../components/GameSettings.jsx';
import JobPanel from '../components/JobPanel.jsx';
import SeedPanel from '../components/SeedPanel.jsx';
import TipPreviewPanel from '../components/TipPreviewPanel.jsx';
import { useJob } from '../hooks/useJob.js';
import { useSeeds } from '../hooks/useSeeds.js';

const IDLE_PREVIEW = { status: 'idle', tips: null, error: null };

export default function Preview() {
  const { filename } = useParams();
  // Keyed by filename, so switching videos remounts the page and drops seeds,
  // settings and job state together, with no setState inside an effect.
  return <PreviewPage key={filename} filename={filename} />;
}

function PreviewPage({ filename }) {
  const url = useMemo(() => thumbnailUrl(filename), [filename]);

  const [color, setColor] = useState('#e53935');
  const [threshold, setThreshold] = useState(120);

  // Load state is stored together with the url it belongs to, and the status
  // is derived during render. Resetting to 'loading' by calling setStatus at
  // the top of the load effect would be a synchronous setState inside an
  // effect, which triggers a cascading re-render (and react-hooks flags it);
  // deriving it means switching videos shows 'loading' on the very first
  // render, with no extra pass.
  const [load, setLoad] = useState({ url: null, status: 'loading' });
  const status = load.url === url ? load.status : 'loading';

  // Crop region, in frame pixels. null means "search the whole frame".
  // Also keyed by url, so picking a different video drops the old region
  // without another setState in an effect.
  const [roiState, setRoiState] = useState({ url: null, roi: null });
  const roi = roiState.url === url ? roiState.roi : null;
  const setRoi = (nextRoi) => setRoiState({ url, roi: nextRoi });
  // What the detector found on the current settings.
  const [result, setResult] = useState({ groups: [], largest: null });
  // Frame size, kept in state (not just the ref) so the overlays can size
  // themselves once the image has loaded.
  const [dims, setDims] = useState({ width: 0, height: 0 });

  const canvasRef = useRef(null);
  const sourceRef = useRef(null); // original ImageData, captured once per video

  // Steps 4 and 5: submit the job and poll it to completion.
  const job = useJob(filename);

  // The two seed clicks. Picking is opt-in ("Mark players"), so the original
  // frame stays in crop-drag mode by default.
  const {
    seeds,
    colors,
    next,
    error: seedError,
    pick,
    swap,
    reset: resetSeeds,
  } = useSeeds(filename);
  const [marking, setMarking] = useState(false);
  const pickingSeeds = marking && next !== null;
  const order = seedOrder(seeds);

  // Referee settings, as the raw text of the fields. Blank = processor default.
  const [pinHold, setPinHold] = useState('');
  const [leadMargin, setLeadMargin] = useState('');
  const settings = parseGameSettings({ pinHold, leadMargin });
  const hasSettingsError = Object.keys(settings.errors).length > 0;

  const blockedReason =
    order === 'swapped'
      ? 'Swap the seeds first: P1 must be the player on the left.'
      : hasSettingsError
        ? 'Fix the game settings above.'
        : null;

  const jobOptions = {
    p1Seed: seeds.p1,
    p2Seed: seeds.p2,
    pinHold: settings.pinHold,
    leadMargin: settings.leadMargin,
  };

  // Tip preview: where the tracker puts each thumb tip on one frame.
  const [tipPreview, setTipPreview] = useState(IDLE_PREVIEW);
  const runTipPreview = async () => {
    setTipPreview({ status: 'loading', tips: null, error: null });
    try {
      const tips = await fetchPreview(filename, seeds.p1, seeds.p2);
      setTipPreview({ status: 'done', tips, error: null });
    } catch (e) {
      setTipPreview({ status: 'error', tips: null, error: e.message });
    }
  };
  // The dots are drawn on the thumbnail, so only when the preview is of that
  // same (first) frame.
  const tipsOnFrame =
    tipPreview.status === 'done' && tipPreview.tips.frame === 0 ? tipPreview.tips : undefined;

  const handleReset = () => {
    resetSeeds();
    setMarking(false);
    setTipPreview(IDLE_PREVIEW);
  };
  const handleSwap = () => {
    swap();
    setTipPreview(IDLE_PREVIEW);
  };

  // Load the thumbnail and capture its pixels.
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const ctx = off.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      sourceRef.current = ctx.getImageData(0, 0, off.width, off.height);
      setDims({ width: off.width, height: off.height });
      setLoad({ url, status: 'ready' });
    };
    img.onerror = () => setLoad({ url, status: 'error' });
    img.src = url;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [url]);

  // Re-binarize whenever the settings change, and find the connected groups.
  //
  // The work is deferred to a requestAnimationFrame: dragging the slider fires
  // many change events per second, and without this each one would binarize
  // and search the whole frame synchronously inside the event handler. One run
  // per frame coalesces the bursts, and a pending run is cancelled when the
  // settings change again.
  useEffect(() => {
    if (status !== 'ready') return;
    const src = sourceRef.current;

    const handle = requestAnimationFrame(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = src.width;
      canvas.height = src.height;

      const { rgba, groups, largest } = analyzeFrame(src, color, threshold, roi);
      canvas
        .getContext('2d')
        .putImageData(new ImageData(rgba, src.width, src.height), 0, 0);

      setResult({ groups, largest });
    });

    return () => cancelAnimationFrame(handle);
  }, [status, color, threshold, roi]);

  const { groups, largest } = result;

  return (
    <Stack spacing={3}>
      <Box>
        <Button component={Link} to="/videos" sx={{ ml: -1.5, mb: 0.5 }}>
          ← All videos
        </Button>
        <Typography variant="h4" component="h1" sx={{ overflowWrap: 'anywhere' }}>
          {filename}
        </Typography>
      </Box>

      {status === 'loading' && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      )}
      {status === 'error' && <Alert severity="error">Could not load the thumbnail.</Alert>}
      {status === 'ready' && (
        <>
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
            <FramePanel
              title="Original"
              hint={pickingSeeds ? `click to place ${next.toUpperCase()}` : 'drag to set a search region'}
              highlight={pickingSeeds}
            >
              <img src={url} alt={`First frame of ${filename}`} style={{ width: '100%', display: 'block' }} />
              <FrameOverlay
                width={dims.width}
                height={dims.height}
                centroid={largest?.centroid}
                roi={roi}
                onRoiChange={setRoi}
                interactive
                seeds={seeds}
                tips={tipsOnFrame}
                onSeedPick={pickingSeeds ? pick : undefined}
              />
            </FramePanel>
            <FramePanel title="Binarized" hint="updates live">
              <canvas
                ref={canvasRef}
                style={{ width: '100%', display: 'block', imageRendering: 'pixelated' }}
                data-testid="binarized-canvas"
              />
              <FrameOverlay
                width={dims.width}
                height={dims.height}
                centroid={largest?.centroid}
                seeds={seeds}
              />
            </FramePanel>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gap: 2.5,
              alignItems: 'start',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            }}
          >
            <Stack spacing={2.5}>
              <SeedPanel
                seeds={seeds}
                colors={colors}
                next={next}
                error={seedError}
                order={order}
                marking={marking}
                onStartMarking={() => setMarking(true)}
                onSwap={handleSwap}
                onReset={handleReset}
                onUseColor={setColor}
              />
              <TipPreviewPanel ready={order === 'ok'} state={tipPreview} onRun={runTipPreview} />
              <GameSettings
                pinHold={pinHold}
                leadMargin={leadMargin}
                errors={settings.errors}
                onPinHold={setPinHold}
                onLeadMargin={setLeadMargin}
              />
            </Stack>

            <Stack spacing={2.5}>

              <Paper variant="outlined" sx={{ p: 2.5 }}>
                <Typography variant="h6" gutterBottom>
                  Color detector
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  For single-color runs without marked players. The thumb-war tracker finds skin
                  on its own and ignores these.
                </Typography>

                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
                  <Box
                    component="label"
                    htmlFor="target-color"
                    sx={{ fontWeight: 700, fontSize: 15 }}
                  >
                    Target color
                  </Box>
                  <input
                    id="target-color"
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    data-testid="color-picker"
                    style={{
                      width: 44,
                      height: 30,
                      padding: 0,
                      border: 'none',
                      borderRadius: 8,
                      background: 'none',
                      cursor: 'pointer',
                    }}
                  />
                  <Typography variant="body2" color="text.secondary" component="code">
                    {color.toUpperCase()}
                  </Typography>
                </Stack>

                <Typography id="threshold-label" sx={{ fontWeight: 700, fontSize: 15 }}>
                  Threshold: {threshold}
                </Typography>
                <Slider
                  aria-labelledby="threshold-label"
                  min={0}
                  max={442}
                  value={threshold}
                  onChange={(_, v) => setThreshold(v)}
                  data-testid="threshold-slider"
                />
                <Typography variant="caption" color="text.secondary" display="block">
                  A pixel turns white when its distance to the target color is less than this.
                  0 matches nothing; 442 matches everything.
                </Typography>

                <Stack
                  direction="row"
                  spacing={3}
                  useFlexGap
                  sx={{ flexWrap: 'wrap', mt: 2.5, pt: 2, borderTop: 1, borderColor: 'divider' }}
                  data-testid="stats"
                >
                  <Stat label="Groups found" value={groups.length} />
                  <Stat label="Largest group" value={largest ? `${largest.size} px` : '--'} />
                  <Stat
                    label="Centroid"
                    value={largest ? `(${largest.centroid.x}, ${largest.centroid.y})` : 'no match'}
                    testId="centroid"
                  />
                </Stack>

                {/* The search region's readout and reset. */}
                <Stack
                  direction="row"
                  spacing={2}
                  useFlexGap
                  sx={{ mt: 2, alignItems: 'center', flexWrap: 'wrap' }}
                >
                  {roi ? (
                    <>
                      <Chip
                        size="small"
                        label={`Search region: x=${roi.x} y=${roi.y} w=${roi.width} h=${roi.height}`}
                      />
                      <Button size="small" onClick={() => setRoi(null)} data-testid="clear-roi">
                        Clear region
                      </Button>
                    </>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Searching the whole frame. Drag a rectangle on the original to search only
                      part of it.
                    </Typography>
                  )}
                </Stack>
              </Paper>
            </Stack>
          </Box>
        </>
      )}

      <JobPanel
        {...job}
        onSubmit={job.submit}
        onReset={job.reset}
        disabled={status !== 'ready' || Boolean(blockedReason)}
        blockedReason={blockedReason}
        targetColor={color}
        threshold={threshold}
        roi={roi}
        thumbWar={order !== 'incomplete'}
        options={jobOptions}
      />
    </Stack>
  );
}

/** One frame with its title bar. The overlay is pinned to the frame, not the card. */
function FramePanel({ title, hint, highlight = false, children }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        borderColor: highlight ? 'primary.main' : undefined,
        transition: 'border-color 150ms ease',
      }}
    >
      <Stack
        direction="row"
        sx={{ px: 0.5, pb: 1, justifyContent: 'space-between', alignItems: 'baseline' }}
      >
        <Typography variant="subtitle1">{title}</Typography>
        <Typography variant="caption" color={highlight ? 'primary.main' : 'text.secondary'}>
          {hint}
        </Typography>
      </Stack>
      {/* position: relative establishes the box the overlay is pinned to. */}
      <Box sx={{ position: 'relative', lineHeight: 0, borderRadius: 1.5, overflow: 'hidden' }}>
        {children}
      </Box>
    </Paper>
  );
}

function Stat({ label, value, testId }) {
  return (
    <Box>
      <Typography
        variant="caption"
        color="text.secondary"
        display="block"
        sx={{ textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}
      >
        {label}
      </Typography>
      <Typography variant="h6" data-testid={testId}>
        {value}
      </Typography>
    </Box>
  );
}
