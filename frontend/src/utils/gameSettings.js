/**
 * Parses the optional referee fields. A blank field is null, which means
 * "don't send it, use the processor's default". pinHold is seconds (> 0);
 * leadMargin is whole pixels (>= 1).
 */
export function parseGameSettings({ pinHold, leadMargin }) {
  const errors = {};
  let hold = null;
  let margin = null;

  if (pinHold.trim() !== '') {
    const n = Number(pinHold);
    if (!Number.isFinite(n) || n <= 0) errors.pinHold = 'Must be greater than 0';
    else hold = n;
  }
  if (leadMargin.trim() !== '') {
    const n = Number(leadMargin);
    if (!Number.isInteger(n) || n < 1) errors.leadMargin = 'Must be a whole number, 1 or more';
    else margin = n;
  }
  return { pinHold: hold, leadMargin: margin, errors };
}