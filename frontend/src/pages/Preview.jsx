import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { fetchPreview, thumbnailUrl, videoUrl } from '../api.js';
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

/**
 * One video: mark the two players on its first frame, check where the
 * tracker puts the thumb tips, set the referee's numbers, and process it.
 */
function PreviewPage({ filename }) {
  const url = useMemo(() => thumbnailUrl(filename), [filename]);

  // Load state is stored together with the url it belongs to, and the status
  // is derived during render. Resetting to 'loading' by calling setStatus at
  // the top of the load effect would be a synchronous setState inside an
  // effect, which triggers a cascading re-render (and react-hooks flags it);
  // deriving it means switching videos shows 'loading' on the very first
  // render, with no extra pass.
  const [load, setLoad] = useState({ url: null, status: 'loading', width: 0, height: 0 });
  const status = load.url === url ? load.status : 'loading';

  // Submit the job and poll it to completion.
  const job = useJob(filename);

  // The two seed clicks. Picking is opt-in ("Mark players"), so a stray click
  // on the frame does nothing.
  const { seeds, next, pick, swap, reset: resetSeeds } = useSeeds();
  const [marking, setMarking] = useState(false);
  const pickingSeeds = marking && next !== null;

  // The left panel shows either the first frame (where the players are
  // marked) or the video itself.
  const [view, setView] = useState('frame');
  const [playError, setPlayError] = useState(false);
  const startMarking = () => {
    setView('frame');
    setMarking(true);
  };
  const order = seedOrder(seeds);

  // Referee settings, as the raw text of the fields. Blank = processor default.
  const [pinHold, setPinHold] = useState('');
  const [leadMargin, setLeadMargin] = useState('');
  const settings = parseGameSettings({ pinHold, leadMargin });
  const hasSettingsError = Object.keys(settings.errors).length > 0;

  const blockedReason =
    order === 'incomplete'
      ? 'Mark both players first.'
      : order === 'swapped'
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

  // Load the thumbnail, to learn the frame size the overlay is drawn in.
  useEffect(() => {
    const img = new Image();
    img.onload = () =>
      setLoad({ url, status: 'ready', width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => setLoad({ url, status: 'error', width: 0, height: 0 });
    img.src = url;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [url]);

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
        <Box
          sx={{
            display: 'grid',
            gap: 2.5,
            alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          }}
        >
          <Paper
            variant="outlined"
            sx={{
              p: 1.5,
              borderColor: pickingSeeds ? 'primary.main' : undefined,
              transition: 'border-color 150ms ease',
              position: { md: 'sticky' },
              top: { md: 96 },
            }}
          >
            <Stack
              direction="row"
              spacing={1}
              sx={{ px: 0.5, pb: 1.25, justifyContent: 'space-between', alignItems: 'center' }}
            >
              <ToggleButtonGroup
                size="small"
                exclusive
                value={view}
                onChange={(_, v) => v && setView(v)}
                aria-label="Show the first frame or play the video"
              >
                <ToggleButton value="frame" data-testid="view-frame" sx={{ px: 1.5, textTransform: 'none' }}>
                  First frame
                </ToggleButton>
                <ToggleButton value="video" data-testid="view-video" sx={{ px: 1.5, textTransform: 'none' }}>
                  Play video
                </ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="caption" color={pickingSeeds ? 'primary.main' : 'text.secondary'}>
                {view === 'frame' && pickingSeeds ? `click to place ${next.toUpperCase()}` : ''}
              </Typography>
            </Stack>

            {view === 'frame' ? (
              /* position: relative establishes the box the overlay is pinned to. */
              <Box sx={{ position: 'relative', lineHeight: 0, borderRadius: 1.5, overflow: 'hidden' }}>
                <img
                  src={url}
                  alt={`First frame of ${filename}`}
                  style={{ width: '100%', display: 'block' }}
                />
                <FrameOverlay
                  width={load.width}
                  height={load.height}
                  seeds={seeds}
                  tips={tipsOnFrame}
                  onSeedPick={pickingSeeds ? pick : undefined}
                />
              </Box>
            ) : videoUrl(filename) && !playError ? (
              <Box
                component="video"
                data-testid="video-player"
                src={videoUrl(filename)}
                poster={url}
                controls
                playsInline
                preload="metadata"
                onError={() => setPlayError(true)}
                sx={{ width: '100%', display: 'block', borderRadius: 1.5, bgcolor: '#000' }}
              />
            ) : (
              <Alert severity="info" data-testid="video-unplayable">
                {videoUrl(filename)
                  ? 'This browser can’t play this video. iPhone videos recorded in HEVC play in Safari but may not in other browsers. The tracker can still process it.'
                  : 'There is no video to play in mock mode.'}
              </Alert>
            )}
          </Paper>

          <Stack spacing={2.5}>
            <SeedPanel
              seeds={seeds}
              next={next}
              order={order}
              marking={marking}
              onStartMarking={startMarking}
              onSwap={handleSwap}
              onReset={handleReset}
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
        </Box>
      )}

      <JobPanel
        {...job}
        onSubmit={job.submit}
        onReset={job.reset}
        disabled={status !== 'ready' || Boolean(blockedReason)}
        blockedReason={status === 'ready' ? blockedReason : null}
        options={jobOptions}
        videoSrc={videoUrl(filename)}
        poster={url}
      />
    </Stack>
  );
}
