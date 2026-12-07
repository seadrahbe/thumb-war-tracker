import { Box, Stack, Typography } from '@mui/material';

/**
 * The title block every tab page starts with, so the pages line up: a small
 * uppercase label, the heading, and a line of explanation.
 */
export default function PageHeader({ eyebrow, title, subtitle, action }) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={{ mb: 4, justifyContent: 'space-between', alignItems: { sm: 'flex-end' } }}
    >
      <Box>
        {eyebrow && (
          <Typography variant="overline" color="primary" component="p">
            {eyebrow}
          </Typography>
        )}
        <Typography variant="h4" component="h1">
          {title}
        </Typography>
        {subtitle && (
          <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 620 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {action}
    </Stack>
  );
}
