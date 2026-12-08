import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppBar, Box, Container, Tab, Tabs, Toolbar, Typography } from '@mui/material';
import Upload from './pages/Upload.jsx';
import MyUploads from './pages/MyUploads.jsx';
import VideoChooser from './pages/VideoChooser.jsx';
import Preview from './pages/Preview.jsx';
import About from './pages/About.jsx';
import { BRAND_FONT } from './theme.js';

/** The tabs, in order. Upload is where the app opens. */
const TABS = [
  { path: '/upload', label: 'Upload' },
  { path: '/uploads', label: 'My uploads' },
  { path: '/videos', label: 'All videos' },
  { path: '/about', label: 'About' },
];

/**
 * A thumbs-up that wiggles now and then. The second one faces the other way,
 * so the title reads as two players squaring off.
 */
function Thumb({ mirrored = false }) {
  const flip = mirrored ? 'scaleX(-1) ' : '';
  return (
    <Box
      component="span"
      role="img"
      aria-label="thumbs up"
      sx={{
        fontSize: { xs: 26, sm: 32 },
        lineHeight: 1,
        display: 'inline-block',
        transform: `${flip}rotate(0deg)`,
        transformOrigin: '50% 80%',
        animation: `${mirrored ? 'thumb-wiggle-r' : 'thumb-wiggle'} 2.4s ease-in-out infinite`,
        // The mirrored thumb moves a beat later, like a reply.
        animationDelay: mirrored ? '0.3s' : '0s',
        '@keyframes thumb-wiggle': {
          '0%, 70%, 100%': { transform: 'rotate(0deg)' },
          '78%': { transform: 'rotate(-14deg)' },
          '86%': { transform: 'rotate(10deg)' },
          '94%': { transform: 'rotate(-4deg)' },
        },
        '@keyframes thumb-wiggle-r': {
          '0%, 70%, 100%': { transform: 'scaleX(-1) rotate(0deg)' },
          '78%': { transform: 'scaleX(-1) rotate(-14deg)' },
          '86%': { transform: 'scaleX(-1) rotate(10deg)' },
          '94%': { transform: 'scaleX(-1) rotate(-4deg)' },
        },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    >
      👍
    </Box>
  );
}

export default function App() {
  const { pathname } = useLocation();
  // A preview page belongs to no tab, so none is highlighted there.
  const current = TABS.find((t) => t.path === pathname)?.path ?? false;

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar
        position="sticky"
        color="transparent"
        sx={{
          bgcolor: 'rgba(15, 16, 20, 0.86)',
          backdropFilter: 'blur(12px)',
          borderBottom: 1,
          borderColor: 'divider',
          boxShadow: 'none',
        }}
      >
        <Container maxWidth="lg">
          <Toolbar
            disableGutters
            sx={{
              minHeight: { xs: 64, sm: 76 },
              columnGap: 3,
              flexWrap: 'wrap',
              justifyContent: 'space-between',
            }}
          >
            <Box
              component={Link}
              to="/upload"
              data-testid="brand"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                color: 'inherit',
                textDecoration: 'none',
                py: { xs: 1, sm: 0 },
              }}
            >
              <Thumb />
              <Typography
                component="span"
                sx={{
                  fontFamily: BRAND_FONT,
                  fontSize: { xs: 26, sm: 34 },
                  lineHeight: 1,
                  textTransform: 'uppercase',
                  letterSpacing: { xs: 0.8, sm: 1.4 },
                  // Optical nudge: Anton sits a little high next to emoji.
                  pt: '3px',
                }}
              >
                Thumb War Tracker
              </Typography>
              <Thumb mirrored />
            </Box>

            <Tabs
              value={current}
              textColor="primary"
              indicatorColor="primary"
              variant="scrollable"
              scrollButtons={false}
              aria-label="Sections"
              sx={{
                minHeight: { xs: 48, sm: 76 },
                mx: { xs: -1, sm: 0 },
                '& .MuiTab-root': {
                  minHeight: { xs: 48, sm: 76 },
                  px: { xs: 1, sm: 1.75 },
                  fontSize: { xs: 11.5, sm: 12.5 },
                  letterSpacing: { xs: 0.6, sm: 1.2 },
                },
              }}
            >
              {TABS.map((t) => (
                <Tab
                  key={t.path}
                  value={t.path}
                  label={t.label}
                  component={Link}
                  to={t.path}
                  data-testid={`tab-${t.path.slice(1)}`}
                />
              ))}
            </Tabs>
          </Toolbar>
        </Container>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 }, flex: 1 }}>
        <Routes>
          <Route path="/" element={<Navigate to="/upload" replace />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/uploads" element={<MyUploads />} />
          <Route path="/videos" element={<VideoChooser />} />
          <Route path="/about" element={<About />} />
          <Route path="/preview/:filename" element={<Preview />} />
          <Route path="*" element={<Navigate to="/upload" replace />} />
        </Routes>
      </Container>
    </Box>
  );
}
