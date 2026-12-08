import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  Link as MuiLink,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import TracksView from './TracksView.jsx';

/**
 * Steps 4 and 5: submit the job, then show its progress and the finished CSV.
 *
 * The button is disabled while a job is in flight, so the same settings cannot
 * be queued twice by an impatient double-click.
 *
 * Progress is genuinely unknowable here -- the status endpoint reports only
 * processing/done/error, with no percentage -- so this shows an indeterminate
 * bar and a live elapsed count rather than inventing one.
 *
 * It needs both players marked; the page passes a blockedReason until then.
 */
export default function JobPanel({
  jobId,
  status,
  resultUrl,
  error,
  submitting,
  elapsed,
  onSubmit,
  onReset,
  disabled,
  blockedReason,
  options,
  videoSrc,
  poster,
}) {
  const running = status === 'processing';

  return (
    <Paper variant="outlined" sx={{ p: 2.5 }}>
      <Typography variant="h6" gutterBottom>
        Process video
      </Typography>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Runs the thumb-war tracker from the two hand clicks and writes a CSV with each thumb tip&apos;s
        position and the referee&apos;s verdict for every frame.
      </Typography>

      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button
          variant="contained"
          onClick={() => onSubmit(options)}
          disabled={disabled || submitting || running}
          data-testid="process-button"
        >
          {submitting
            ? 'Submitting...'
            : running
              ? 'Processing...'
              : 'Process Video with These Settings'}
        </Button>

        {(status === 'done' || status === 'error') && (
          <Button variant="outlined" onClick={onReset}>
            Start another
          </Button>
        )}
      </Stack>

      {blockedReason && (
        <Typography
          variant="caption"
          color="warning.main"
          display="block"
          sx={{ mt: 1 }}
          data-testid="blocked-reason"
        >
          {blockedReason}
        </Typography>
      )}

      {status && (
        <Box sx={{ mt: 2.5 }} data-testid="job-status">
          <Stack
            direction="row"
            spacing={1.5}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Chip
              size="small"
              label={status}
              color={status === 'done' ? 'success' : status === 'error' ? 'error' : 'warning'}
            />
            {jobId && (
              <Typography variant="caption" color="text.secondary" component="code">
                {jobId}
              </Typography>
            )}
            {running && (
              <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                {elapsed}s
              </Typography>
            )}
          </Stack>

          {running && <LinearProgress sx={{ mt: 1.5 }} />}

          {status === 'done' && resultUrl && (
            <Stack spacing={2} sx={{ mt: 2 }}>
              <TracksView resultUrl={resultUrl} videoSrc={videoSrc} poster={poster} />
              <Stack
                direction="row"
                spacing={1.5}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Button
                  variant="outlined"
                  component={MuiLink}
                  href={resultUrl}
                  download
                  data-testid="csv-link"
                >
                  Download CSV
                </Button>
                <Typography variant="caption" color="text.secondary">
                  Each frame&apos;s thumb tip positions and the referee&apos;s call.
                </Typography>
              </Stack>
            </Stack>
          )}

          {status === 'error' && (
            <Alert severity="error" sx={{ mt: 1.5 }} data-testid="job-error">
              {error}
            </Alert>
          )}
        </Box>
      )}
    </Paper>
  );
}