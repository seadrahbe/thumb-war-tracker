/**
 * Whether the two seeds are in the order the tracker needs: P1 is the player on
 * the LEFT. It grows P1 from the left edge and P2 from the right. useSeeds
 * always orders the clicks this way, and the tracker reorders swapped seeds
 * itself, so 'swapped' is not expected from the page; it is kept as a check.
 * Returns 'incomplete' | 'ok' | 'swapped'.
 */
export function seedOrder(seeds) {
  if (!seeds.p1 || !seeds.p2) return 'incomplete';
  return seeds.p1.x < seeds.p2.x ? 'ok' : 'swapped';
}