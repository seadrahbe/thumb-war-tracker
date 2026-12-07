/**
 * Whether the two seeds are in the order the tracker needs: P1 is the player on
 * the LEFT. It grows P1 from the left edge and P2 from the right, so swapped
 * seeds fight the split and give bad tracks with no error.
 * Returns 'incomplete' | 'ok' | 'swapped'.
 */
export function seedOrder(seeds) {
  if (!seeds.p1 || !seeds.p2) return 'incomplete';
  return seeds.p1.x < seeds.p2.x ? 'ok' : 'swapped';
}