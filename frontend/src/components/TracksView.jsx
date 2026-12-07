import { useEffect, useState } from 'react';
import { Alert, CircularProgress, Stack } from '@mui/material';
import { fetchTracksCsv } from '../api.js';
import { parseTracksCsv } from '../utils/parseTracksCsv.js';
import TrackChart from './TrackChart.jsx';
import VerdictPanel from './VerdictPanel.jsx';

export default function TracksView({ resultUrl, pinLine }) {
  // The outcome is stored with the url it belongs to, and "loading" is derived
  // during render. Resetting state at the top of the effect would be a
  // synchronous setState inside an effect, which triggers a cascading render.
  const [loaded, setLoaded] = useState({ url: null, rows: null, error: null });

  useEffect(() => {
    let cancelled = false;
    fetchTracksCsv(resultUrl)
      .then((text) => {
        const rows = parseTracksCsv(text);
        if (!cancelled) setLoaded({ url: resultUrl, rows, error: null });
      })
      .catch((e) => {
        if (!cancelled) setLoaded({ url: resultUrl, rows: null, error: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [resultUrl]);

  const current = loaded.url === resultUrl ? loaded : null;

  if (!current) return <CircularProgress />;
  if (current.error) return <Alert severity="error">{current.error}</Alert>;
  return (
    <Stack spacing={2}>
      <VerdictPanel rows={current.rows} />
      <TrackChart rows={current.rows} pinLine={pinLine} />
    </Stack>
  );
}