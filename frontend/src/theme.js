import { createTheme } from '@mui/material';

/**
 * The app's look: dark, warm, restrained. Amber is the one accent; cyan and
 * orange stay reserved for P1 and P2 (see FrameOverlay and VerdictReplay), so
 * they are not used as UI colors here.
 *
 * Fonts come from Google Fonts in index.html, with system fallbacks:
 *   - Anton, heavy and condensed, for the all-caps brand title only;
 *   - Archivo for headings;
 *   - Inter for text.
 */
export const BRAND_FONT = '"Anton", "Impact", "Arial Narrow Bold", sans-serif';
const heading = '"Archivo", "Inter", system-ui, sans-serif';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#f5c451', contrastText: '#1a1405' },
    secondary: { main: '#ff7a7a' },
    background: { default: '#0f1014', paper: '#17181e' },
    divider: 'rgba(255, 255, 255, 0.08)',
    text: { primary: '#eeebe5', secondary: '#9d99a8' },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Inter", system-ui, "Segoe UI", Roboto, sans-serif',
    // Page headings stay clearly smaller than the brand title in the header.
    h3: { fontFamily: heading, fontWeight: 800, letterSpacing: -0.6 },
    h4: { fontFamily: heading, fontWeight: 800, letterSpacing: -0.4, fontSize: '1.75rem' },
    h5: { fontFamily: heading, fontWeight: 700, letterSpacing: -0.2 },
    h6: { fontFamily: heading, fontWeight: 700, fontSize: '1.1rem', letterSpacing: -0.1 },
    subtitle1: { fontWeight: 600 },
    overline: { fontWeight: 700, letterSpacing: 1.6, lineHeight: 1.6 },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0.1 },
  },
  components: {
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        // Dark mode tints elevated paper; keep every surface the same flat color.
        root: { backgroundImage: 'none' },
        outlined: { borderColor: 'rgba(255, 255, 255, 0.08)' },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 10, paddingInline: 16 } },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 10 } } },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'uppercase',
          fontWeight: 700,
          fontSize: 12.5,
          letterSpacing: 1.2,
          minWidth: 0,
        },
      },
    },
  },
});
