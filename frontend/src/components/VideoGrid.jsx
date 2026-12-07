import { Box } from '@mui/material';

/** Lays video cards out in as many columns as fit, at least 240px each. */
export default function VideoGrid({ children }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2.5,
        gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
      }}
    >
      {children}
    </Box>
  );
}
