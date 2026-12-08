import { useEffect, useState } from 'react';
import { Paper, Typography } from '@mui/material';
import { fetchVideos } from '../api.js';
import withStatus from '../hocs/withStatus.jsx';
import PageHeader from '../components/PageHeader.jsx';
import VideoCard from '../components/VideoCard.jsx';
import VideoGrid from '../components/VideoGrid.jsx';

function VideoList({ videos }) {
  if (videos.length === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 6, textAlign: 'center' }}>
        <Typography>No videos found.</Typography>
      </Paper>
    );
  }
  return (
    <VideoGrid>
      {videos.map((name) => (
        <VideoCard key={name} filename={name} />
      ))}
    </VideoGrid>
  );
}

const VideoListWithStatus = withStatus(VideoList);

/** The shared sample videos. Uploads are private to their session and are not listed here. */
export default function VideoChooser() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchVideos()
      .then((v) => !cancelled && setVideos(v))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Library"
        title="All videos"
        subtitle="Sample videos anyone can use. Pick one to mark the players and run the tracker. Your own uploads are private and live on the My uploads tab."
      />
      <VideoListWithStatus videos={videos} loading={loading} error={error} />
    </>
  );
}
