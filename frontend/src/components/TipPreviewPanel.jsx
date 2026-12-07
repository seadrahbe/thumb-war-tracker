import { Alert, Button, Paper, Stack, Typography } from '@mui/material';

/**
 * Asks the backend where the tracker puts each thumb tip on one frame, so the
 * two hand clicks can be checked before running the whole video. A thumb
 * hidden under a pin comes back as not found.
 */
export default function TipPreviewPanel({ ready, state, onRun }) {
  const t = state.tips;
  return (
    <Paper variant="outlined" sx={{ p: 2.5 }} data-testid="tip-preview-panel">
      <Typography variant="h6" gutterBottom>
        Preview the thumb tips
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Checks the two hand clicks on one frame before you process the whole video. A
        thumb hidden under a pin is reported as covered.
      </Typography>

      <Button
        variant="outlined"
        onClick={onRun}
        disabled={!ready || state.status === 'loading'}
        data-testid="preview-tips"
      >
        {state.status === 'loading' ? 'Asking the backend...' : 'Preview thumb tips'}
      </Button>

      {state.status === 'error' && (
        <Alert severity="error" sx={{ mt: 1.5 }} data-testid="tip-preview-error">
          {state.error}
        </Alert>
      )}

      {state.status === 'done' && (
        <Stack spacing={0.5} sx={{ mt: 1.5 }}>
          {['p1', 'p2'].map((key) => (
            <Typography key={key} variant="body2" data-testid={`tip-row-${key}`}>
              {key.toUpperCase()}:{' '}
              {t[key].found
                ? `(${t[key].x}, ${t[key].y}) · ${t[key].src}`
                : 'covered (hidden under a pin) or not found'}
            </Typography>
          ))}
          <Typography variant="caption" color="text.secondary">
            Frame {t.frame} ({Number(t.seconds).toFixed(2)}s)
            {t.frame !== 0 && ' - dots are drawn on the thumbnail only for the first frame'}
          </Typography>
        </Stack>
      )}
    </Paper>
  );
}