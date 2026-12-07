import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { FilmIcon } from '../components/Icons.jsx';
import { fetchSessionUploads } from '../api.js';
import withStatus from '../hocs/withStatus.jsx';
import PageHeader from '../components/PageHeader.jsx';
import VideoCard from '../components/VideoCard.jsx';
import VideoGrid from '../components/VideoGrid.jsx';
import { formatBytes, formatTime } from '../utils/format.js';

function UploadList({ uploads }) {
  if (uploads.length === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 6, textAlign: 'center' }} data-testid="no-uploads">
        <Box sx={{ color: 'text.secondary', mb: 1.5 }}>
          <FilmIcon size={40} />
        </Box>
        <Typography variant="h6">Nothing uploaded yet</Typography>
        <Typography color="text.secondary" sx={{ mb: 2.5 }}>
          Videos you upload in this session will show up here.
        </Typography>
        <Button variant="contained" component={Link} to="/upload">
          Upload a video
        </Button>
      </Paper>
    );
  }
  return (
    <VideoGrid>
      {uploads.map((u) => (
        <VideoCard
          key={u.filename}
          filename={u.filename}
          meta={`Uploaded ${formatTime(u.uploadedAt)} · ${formatBytes(u.sizeBytes)}`}
        />
      ))}
    </VideoGrid>
  );
}

const UploadListWithStatus = withStatus(UploadList);

/** The videos this browser uploaded in the current session, newest first. */
export default function MyUploads() {
  const [uploads, setUploads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchSessionUploads()
      .then((u) => !cancelled && setUploads(u))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="This session"
        title="My uploads"
        subtitle="Only you can see these. They are deleted from the server 30 minutes after you close the browser or stop using the app."
        action={
          <Stack direction="row">
            <Button variant="outlined" component={Link} to="/upload">
              Upload another
            </Button>
          </Stack>
        }
      />
      <UploadListWithStatus uploads={uploads} loading={loading} error={error} />
    </>
  );
}
