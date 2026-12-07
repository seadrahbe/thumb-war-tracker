import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { uploadVideo } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import { formatBytes } from '../utils/format.js';
import { CheckIcon, UploadIcon } from '../components/Icons.jsx';

const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v'];
/** Matches spring.servlet.multipart.max-file-size on the server. */
const MAX_BYTES = 1024 ** 3;

const STEPS = [
  { title: 'Upload', text: 'A phone video of one thumb war, filmed from the side.' },
  { title: 'Mark the hands', text: 'Click each player’s hand, left player first.' },
  { title: 'Get the verdict', text: 'The tracker follows both thumbs, the referee calls the winner.' },
];

/** Checked here for a quick answer; the server checks again. */
function problemWith(file) {
  const name = file.name.toLowerCase();
  if (!VIDEO_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return `“${file.name}” is not a video. Use ${VIDEO_EXTENSIONS.join(', ')}.`;
  }
  if (file.size === 0) return `“${file.name}” is empty.`;
  if (file.size > MAX_BYTES) return `“${file.name}” is ${formatBytes(file.size)}. The limit is 1 GB.`;
  return null;
}

/**
 * The landing page: drop or pick a video, watch it upload, then open it.
 * Each upload is private to this browser session: it is listed on the My
 * uploads tab and deleted from the server when the session ends.
 */
export default function Upload() {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  // { status: 'idle' | 'uploading' | 'done' | 'error', file, progress, record, error }
  const [state, setState] = useState({ status: 'idle' });

  const start = async (file) => {
    if (!file) return;
    const problem = problemWith(file);
    if (problem) {
      setState({ status: 'error', error: problem });
      return;
    }
    setState({ status: 'uploading', file, progress: 0 });
    try {
      const record = await uploadVideo(file, (progress) =>
        setState((s) => (s.status === 'uploading' ? { ...s, progress } : s))
      );
      setState({ status: 'done', record });
    } catch (e) {
      setState({ status: 'error', error: e.message });
    }
  };

  const uploading = state.status === 'uploading';

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (!uploading) start(e.dataTransfer.files?.[0]);
  };

  return (
    <>
      <PageHeader
        eyebrow="Step 1 of 3"
        title="Upload a thumb war"
        subtitle="Drop in a video and the tracker will follow both thumbs and decide who won. Your uploads stay private and are deleted when your session ends."
      />

      <Paper
        variant="outlined"
        data-testid="drop-zone"
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        sx={{
          p: { xs: 3, sm: 6 },
          textAlign: 'center',
          borderStyle: 'dashed',
          borderWidth: 2,
          borderColor: dragging ? 'primary.main' : 'divider',
          bgcolor: dragging ? 'rgba(245, 196, 81, 0.05)' : 'background.paper',
          transition: 'border-color 120ms ease, background-color 120ms ease',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={['video/*', ...VIDEO_EXTENSIONS].join(',')}
          hidden
          data-testid="upload-input"
          onChange={(e) => {
            start(e.target.files?.[0]);
            // Clear it, so picking the same file again still fires onChange.
            e.target.value = '';
          }}
        />

        {state.status === 'done' ? (
          <Stack spacing={2} sx={{ alignItems: 'center' }} data-testid="upload-done">
            <Box sx={{ color: 'success.main' }}>
              <CheckIcon size={48} />
            </Box>
            <Typography variant="h5">Upload complete</Typography>
            <Typography color="text.secondary">
              Saved as <strong>{state.record.filename}</strong> ({formatBytes(state.record.sizeBytes)}).
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Button
                variant="contained"
                size="large"
                component={Link}
                to={`/preview/${encodeURIComponent(state.record.filename)}`}
                data-testid="open-upload"
              >
                Open video
              </Button>
              <Button variant="outlined" size="large" onClick={() => inputRef.current?.click()}>
                Upload another
              </Button>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Everything you upload this session is on the{' '}
              <Box component={Link} to="/uploads" sx={{ color: 'primary.main', fontWeight: 700 }}>
                My uploads
              </Box>{' '}
              tab.
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                color: 'primary.main',
                bgcolor: 'rgba(245, 196, 81, 0.1)',
                transform: dragging ? 'translateY(-4px)' : 'none',
                transition: 'transform 150ms ease',
              }}
            >
              <UploadIcon size={30} />
            </Box>
            <Typography variant="h5">
              {uploading ? `Uploading ${state.file.name}…` : 'Drag a video here'}
            </Typography>
            {uploading ? (
              <Box sx={{ width: '100%', maxWidth: 420 }}>
                <LinearProgress
                  variant="determinate"
                  value={Math.round(state.progress * 100)}
                  sx={{ height: 10, borderRadius: 999 }}
                  data-testid="upload-progress"
                />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {Math.round(state.progress * 100)}% of {formatBytes(state.file.size)}
                </Typography>
              </Box>
            ) : (
              <>
                <Typography color="text.secondary">or</Typography>
                <Button
                  variant="contained"
                  size="large"
                  onClick={() => inputRef.current?.click()}
                  data-testid="choose-file"
                >
                  Choose a file
                </Button>
                <Typography variant="body2" color="text.secondary">
                  MP4, MOV, AVI, MKV, WebM or M4V. Up to 1 GB each, 5 videos per session.
                </Typography>
              </>
            )}
          </Stack>
        )}
      </Paper>

      {state.status === 'error' && (
        <Alert severity="error" sx={{ mt: 2 }} data-testid="upload-error">
          {state.error}
        </Alert>
      )}

      <Box
        sx={{
          mt: 4,
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
        }}
      >
        {STEPS.map((step, i) => (
          <Paper key={step.title} variant="outlined" sx={{ p: 2.5, display: 'flex', gap: 2 }}>
            <Box
              aria-hidden="true"
              sx={{
                flex: 'none',
                width: 32,
                height: 32,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 700,
                fontSize: 14,
                color: 'primary.main',
                border: 1,
                borderColor: 'rgba(245, 196, 81, 0.45)',
              }}
            >
              {i + 1}
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontSize: 16 }}>
                {step.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {step.text}
              </Typography>
            </Box>
          </Paper>
        ))}
      </Box>
    </>
  );
}
