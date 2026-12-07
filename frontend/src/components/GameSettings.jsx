import { Paper, Stack, TextField, Typography } from '@mui/material';

/** The two referee numbers the current tracker uses. Blank means "use the default". */
export default function GameSettings({ pinHold, leadMargin, errors, onPinHold, onLeadMargin }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5 }} data-testid="game-settings">
      <Typography variant="h6" gutterBottom>
        Game settings (optional)
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Used only when both players are marked. Leave a field blank to use the
        processor&apos;s default.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          data-testid="pin-hold"
          label="Pin hold (seconds)"
          type="number"
          size="small"
          value={pinHold}
          placeholder="3"
          onChange={(e) => onPinHold(e.target.value)}
          error={Boolean(errors.pinHold)}
          helperText={errors.pinHold ?? 'How long a pin must hold to win.'}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          data-testid="lead-margin"
          label="Lead margin (pixels)"
          type="number"
          size="small"
          value={leadMargin}
          placeholder="auto"
          onChange={(e) => onLeadMargin(e.target.value)}
          error={Boolean(errors.leadMargin)}
          helperText={errors.leadMargin ?? 'How far one thumb must be above the other to lead.'}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Stack>
    </Paper>
  );
}