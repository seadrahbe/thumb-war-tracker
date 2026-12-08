import { Button, Paper, Stack, Typography } from '@mui/material';

/**
 * Instructions and readout for the two seed clicks. The clicking itself
 * happens on FrameOverlay; this only shows where the picker stands.
 *
 * The seeds are each player's HAND (the middle of the back of the hand or
 * fist), not the thumb. They can be clicked in either order: the left hand
 * becomes P1 (see useSeeds). Picking is
 * opt-in: clicks on the frame do nothing until "Mark players" is pressed.
 */
export default function SeedPanel({ seeds, next, marking, onStartMarking, onReset }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5 }} data-testid="seed-panel">
      <Typography variant="h6" gutterBottom>
        Mark the two players
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {!next
          ? 'Both players are marked. Reset to pick again.'
          : marking
            ? next === 'p1'
              ? "Click the middle of either player's hand."
              : "Now click the middle of the other player's hand."
            : 'Press "Mark players", then click the middle of each player\'s hand (the back of the hand or fist, not the thumb), in either order. P1 is the player on the left.'}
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
              <Typography variant="body2" component="code" sx={{ whiteSpace: 'nowrap' }}>
                {seeds[key].x}, {seeds[key].y}
              </Typography>
            ) : (
              <Typography variant="body2" color="text.secondary">
                not set
              </Typography>
            )}
          </Stack>
        ))}
      </Stack>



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