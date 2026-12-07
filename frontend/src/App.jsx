import { Navigate, Route, Routes } from 'react-router-dom';
import { AppBar, Box, Container, Toolbar, Typography } from '@mui/material';
import VideoChooser from './pages/VideoChooser.jsx';
import Preview from './pages/Preview.jsx';

export default function App() {
  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <Box
            component="span"
            role="img"
            aria-label="thumbs up"
            sx={{
              fontSize: 28,
              mr: 1.25,
              display: 'inline-block',
              transformOrigin: '50% 80%',
              animation: 'thumb-wiggle 2.4s ease-in-out infinite',
              '@keyframes thumb-wiggle': {
                '0%, 70%, 100%': { transform: 'rotate(0deg)' },
                '78%': { transform: 'rotate(-14deg)' },
                '86%': { transform: 'rotate(10deg)' },
                '94%': { transform: 'rotate(-4deg)' },
              },
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          >
            👍
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: 0.3 }}>
            Thumb War Tracker
          </Typography>
        </Toolbar>
      </AppBar>
      <Container sx={{ py: 3 }}>
        <Routes>
          <Route path="/" element={<Navigate to="/videos" replace />} />
          <Route path="/videos" element={<VideoChooser />} />
          <Route path="/preview/:filename" element={<Preview />} />
          <Route path="*" element={<Navigate to="/videos" replace />} />
        </Routes>
      </Container>
    </>
  );
}