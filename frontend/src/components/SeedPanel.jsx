import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';

/**
 * Instructions and readout for the two seed clicks. The clicking itself
 * happens on FrameOverlay; this only shows where the picker stands.
 *
 * Picking is opt-in: the overlay stays in crop-drag mode until the user
 * presses "Mark players", so the default behavior of the preview page is
 * unchanged.
 */
export default function SeedPanel({
  seeds,
  colors,
  next,
  error,
  marking,
  onStartMarking,
  onReset,
  onUseColor,
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }} data-testid="seed-panel">
      <Typography variant="h6" gutterBottom>
        Mark the two players
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {!next
          ? 'Both players are marked. Reset to pick again.'
          : marking
            ? `Click on ${next.toUpperCase()}'s thumb or hand in the original frame.`
            : 'Press "Mark players", then click each player in the original frame.'}
      </Typography>

      <Stack spacing={1}>
        {['p1', 'p2'].map((key) => (
          <Stack
            key={key}
            direction="row"
            spacing={1.5}
            sx={{ alignItems: 'center' }}
            data-testid={`seed-row-${key}`}
          >
            <Typography sx={{ width: 28, fontWeight: 'bold' }}>{key.toUpperCase()}</Typography>
            {seeds[key] ? (
              <>
                <Typography variant="body2" component="code">
                  {seeds[key].x}, {seeds[key].y}
                </Typography>
                {colors[key] && (
                  <>
                    <Box
                      sx={{
                        width: 18,
                        height: 18,
                        borderRadius: 0.5,
                        border: '1px solid #888',
                        bgcolor: `#${colors[key]}`,
                      }}
                    />
                    <Typography variant="body2" component="code">
                      {colors[key]}
                    </Typography>
                    {onUseColor && (
                      <Button
                        size="small"
                        onClick={() => onUseColor(`#${colors[key].toLowerCase()}`)}
                      >
                        Use as target color
                      </Button>
                    )}
                  </>
                )}
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                not set
              </Typography>
            )}
          </Stack>
        ))}
      </Stack>

      {error && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          Could not read the color: {error}
        </Alert>
      )}

      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
        {next && !marking && (
          <Button variant="contained" onClick={onStartMarking} data-testid="mark-players">
            Mark players
          </Button>
        )}
        <Button onClick={onReset} disabled={!seeds.p1}>
          Reset seeds
        </Button>
      </Stack>
    </Paper>
  );
}