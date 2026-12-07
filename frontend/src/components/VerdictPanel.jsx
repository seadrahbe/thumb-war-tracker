import { Alert } from '@mui/material';
import { formatVerdict, summarize } from '../utils/verdict.js';

export default function VerdictPanel({ rows }) {
  const summary = summarize(rows);
  return (
    <Alert severity={summary.winner ? 'success' : 'info'} data-testid="verdict">
      {formatVerdict(summary)}
    </Alert>
  );
}