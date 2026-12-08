import { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { BRAND_FONT } from '../theme.js';

const PLAYER_COLORS = { P1: '#4dd0e1', P2: '#ffb74d' };

/**
 * Replays the processed video up to the moment the referee decided the game,
 * freezes on that frame, and announces the winner over it.
 *
 * The stop time is the first P1_WINS / P2_WINS row of the CSV (see
 * summarize in utils/verdict.js), whose seconds are the video's own
 * timestamps. Where the browser supports requestVideoFrameCallback the
 * playhead is checked on every decoded frame, so it stops on the deciding
 * frame; elsewhere the timeupdate event (a few times a second) is the
 * fallback, and the playhead is then set back to the exact time.
 *
 * When the video ended mid-pin, the stop time is its last frame, so it plays
 * to the end and then announces the pinner.
 *
 * It autoplays muted, because browsers only allow muted autoplay. With no
 * winner, the whole video plays and "No winner" is shown at the end.
 */
export default function VerdictReplay({ src, poster, summary }) {
  const videoRef = useRef(null);
  // 'playing' until the game is decided ('decided') or the video ends
  // without a winner ('ended'). 'free' is after "Watch the rest".
  const [phase, setPhase] = useState('playing');
  const [failed, setFailed] = useState(false);
  const stopAt = summary.winner ? summary.winSeconds : null;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    let frameHandle = null;
    let free = false;

    const stopIfDecided = () => {
      if (free || stopAt == null || video.currentTime < stopAt) return false;
      video.pause();
      video.currentTime = stopAt;
      setPhase('decided');
      return true;
    };
    const onFrame = () => {
      frameHandle = null;
      if (!stopIfDecided() && !video.paused) {
        frameHandle = video.requestVideoFrameCallback(onFrame);
      }
    };
    const onPlay = () => {
      // Pressing play on the frozen frame keeps it frozen until "Watch the rest".
      if (stopIfDecided()) return;
      setPhase(free ? 'free' : 'playing');
      if (video.requestVideoFrameCallback && frameHandle == null) {
        frameHandle = video.requestVideoFrameCallback(onFrame);
      }
    };
    const onEnded = () => {
      if (free) return;
      // A win time past the end of the file (it should not happen) still
      // gets its announcement.
      setPhase(stopAt == null ? 'ended' : 'decided');
    };
    const onRestart = (e) => {
      free = e.detail === 'free';
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('timeupdate', stopIfDecided);
    video.addEventListener('ended', onEnded);
    video.addEventListener('replay', onRestart);
    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('timeupdate', stopIfDecided);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('replay', onRestart);
      if (frameHandle != null && video.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(frameHandle);
      }
    };
  }, [stopAt]);

  /** Tells the effect's listeners which mode the next play is in, then plays. */
  const replay = (mode, from) => {
    const video = videoRef.current;
    if (!video) return;
    video.dispatchEvent(new CustomEvent('replay', { detail: mode }));
    if (from != null) video.currentTime = from;
    setPhase(mode === 'free' ? 'free' : 'playing');
    video.play().catch(() => {});
  };

  if (!src || failed) return null;

  const announced = phase === 'decided' || phase === 'ended';
  const color = summary.winner ? PLAYER_COLORS[summary.winner] : '#eeebe5';

  return (
    <Box
      data-testid="verdict-replay"
      sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', bgcolor: '#000' }}
    >
      <Box
        component="video"
        ref={videoRef}
        data-testid="replay-video"
        src={src}
        poster={poster}
        autoPlay
        muted
        playsInline
        controls={!announced}
        preload="auto"
        onError={() => setFailed(true)}
        sx={{ width: '100%', maxHeight: 560, display: 'block', objectFit: 'contain' }}
      />

      {announced && (
        <Box
          data-testid="winner-banner"
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            textAlign: 'center',
            p: 2,
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.75) 100%)',
          }}
        >
          <Stack spacing={1.5} sx={{ alignItems: 'center' }}>
            <Typography
              sx={{
                fontFamily: BRAND_FONT,
                textTransform: 'uppercase',
                letterSpacing: 2,
                lineHeight: 1,
                fontSize: { xs: 44, sm: 72 },
                color,
                textShadow: '0 4px 24px rgba(0,0,0,0.6)',
              }}
            >
              {summary.winner ? `${summary.winner} wins` : 'No winner'}
            </Typography>
            {summary.winner && (
              <Typography sx={{ color: '#fff', fontWeight: 600 }}>
                {summary.endedMidPin
                  ? `Still pinning when the video ended, after a ${summary.pinnedSeconds.toFixed(1)}s pin`
                  : `Decided at ${summary.winSeconds.toFixed(2)}s after a ${summary.pinnedSeconds.toFixed(1)}s pin`}
              </Typography>
            )}
            <Stack direction="row" spacing={1.5} sx={{ pt: 1 }}>
              <Button variant="contained" onClick={() => replay('stop', 0)} data-testid="watch-again">
                Watch again
              </Button>
              {phase === 'decided' && (
                <Button
                  variant="outlined"
                  onClick={() => replay('free')}
                  sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.6)' }}
                  data-testid="watch-rest"
                >
                  Watch the rest
                </Button>
              )}
            </Stack>
          </Stack>
        </Box>
      )}
    </Box>
  );
}
