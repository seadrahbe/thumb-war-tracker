import { Link } from 'react-router-dom';
import { Box, Card, CardActionArea, Typography } from '@mui/material';
import { thumbnailUrl } from '../api.js';

/**
 * One video as a card: its first frame, its name, and an optional line under
 * the name. Clicking it opens the preview page.
 */
export default function VideoCard({ filename, meta, badge }) {
  return (
    <Card
      variant="outlined"
      data-testid="video-card"
      sx={{
        transition: 'transform 150ms ease, border-color 150ms ease',
        '&:hover': { transform: 'translateY(-3px)', borderColor: 'primary.main' },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover': { transform: 'none' } },
      }}
    >
      <CardActionArea component={Link} to={`/preview/${encodeURIComponent(filename)}`}>
        <Box
          sx={{
            position: 'relative',
            aspectRatio: '16 / 10',
            bgcolor: '#0c0d11',
            overflow: 'hidden',
          }}
        >
          <Box
            component="img"
            src={thumbnailUrl(filename)}
            alt=""
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.visibility = 'hidden';
            }}
            sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          {badge && (
            <Box
              sx={{
                position: 'absolute',
                top: 10,
                left: 10,
                px: 1,
                py: 0.25,
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 800,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
              }}
            >
              {badge}
            </Box>
          )}
        </Box>
        <Box sx={{ p: 2 }}>
          <Typography sx={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{filename}</Typography>
          {meta && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              {meta}
            </Typography>
          )}
        </Box>
      </CardActionArea>
    </Card>
  );
}
