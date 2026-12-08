import { useCallback, useState } from 'react';

/**
 * The two seed clicks, one on each player's hand, in either order. Once both
 * are in, the hand further left is P1 and the other P2, since the tracker
 * needs P1 on the left (it grows P1's hand from the left edge of the frame,
 * where that player's arm comes in). After two clicks nothing more is picked
 * until reset. One instance per video: mount the component that calls this
 * with key={filename}.
 */
export function useSeeds() {
  const [seeds, setSeeds] = useState({ p1: null, p2: null });

  const next = !seeds.p1 ? 'p1' : !seeds.p2 ? 'p2' : null;

  const pick = useCallback((point) => {
    setSeeds((s) => {
      if (!s.p1) return { p1: point, p2: null };
      if (s.p2) return s;
      // The second click: order the two so the left hand is P1.
      return point.x < s.p1.x ? { p1: point, p2: s.p1 } : { p1: s.p1, p2: point };
    });
  }, []);

  const reset = useCallback(() => setSeeds({ p1: null, p2: null }), []);

  return { seeds, next, pick, reset };
}
