import { Box, Divider, Paper, Stack, Typography } from '@mui/material';
import PageHeader from '../components/PageHeader.jsx';

const STEPS = [
  [
    'Find the hands',
    'The hand shape is detected by measuring color comparisons with RGB -- specifically, the ratio of red to blue and green. The ratio used stays about the same in light and shadow, so the whole hand is found and the background is left out.',
  ],
  [
    'Separate them',
    'Touching hands blur into one shape. Starting from your click on each hand, the tracker grows each player’s region through smooth skin and stops at the crease where the hands meet.',
  ],
  [
    'Find the thumbs',
    'Each thumb tip is the highest point of that player’s region. The search stays near where the thumb tip was in the last frame, so it can’t jump to something else.',
  ],
  [
    'Spot the pin',
    'The tracker learns how high each thumb normally stands. A thumb pressed below 70% of that height, with the other player’s hand on top of it, is pinned.',
  ],
];

const RULES = [
  [
    'Leading',
    'The higher thumb leads once it is clearly above the other. It keeps the lead until the gap closes to half that, so near-ties don’t flicker back and forth.',
  ],
  [
    'Pinning',
    'While one thumb is held down, the player on top is pinning and a three-second count starts. If the pinned thumb gets free, the count resets.',
  ],
  ['Winning', 'A pin held for three seconds wins. Timing uses the video’s own timestamps, so the frame rate doesn’t matter.'],
  [
    'Lost sight',
    'A thumb that disappears for a moment keeps its last position for a quarter second. If both disappear, the game pauses until they come back.',
  ],
];

const BUILT_WITH = [
  ['Frontend', 'React, Material UI and Vite'],
  ['Server', 'Spring Boot, which runs each video as a background job'],
  ['Tracker', 'Java, with JavaCV to read the video and FFmpeg for thumbnails'],
];

/** A titled list of short term-and-description rows. */
function List({ title, rows }) {
  return (
    <Box component="section">
      <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      <Paper variant="outlined">
        {rows.map(([term, text], i) => (
          <Box key={term}>
            {i > 0 && <Divider />}
            <Box
              sx={{
                px: 2.5,
                py: 2,
                display: 'grid',
                gap: { xs: 0.25, sm: 3 },
                gridTemplateColumns: { xs: '1fr', sm: '160px 1fr' },
              }}
            >
              <Typography sx={{ fontWeight: 600 }}>{term}</Typography>
              <Typography color="text.secondary">{text}</Typography>
            </Box>
          </Box>
        ))}
      </Paper>
    </Box>
  );
}

/** What the app does, how the tracker and referee work, and who made it. */
export default function About() {
  return (
    <Stack spacing={5} sx={{ maxWidth: 820 }}>
      <PageHeader
        title="About"
        subtitle="Thumb War Tracker watches a video of two people thumb wrestling, follows both thumbs frame by frame, and decides who won. The player on the left is P1 and the player on the right is P2."
      />
      <List title="How it works" rows={STEPS} />
      <Box>
        <List title="The rules" rows={RULES} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          Each video is judged as one game. If a clip holds several rounds, only the first win
          is reported.
        </Typography>
      </Box>
      <List title="Built with" rows={BUILT_WITH} />
      <Typography color="text.secondary">
        Made by Jaron Bautista and Seadrah Berger as a final project for SDEV 334 at Green River
        College, taught by Auberon Lopez.
      </Typography>
    </Stack>
  );
}
