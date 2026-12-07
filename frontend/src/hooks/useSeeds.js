import { useCallback, useState } from 'react';

/**
 * The two seed clicks. The first click is P1, the second is P2, and after that
 * nothing more is picked until reset. One instance per video: mount the
 * component that calls this with key={filename}.
 */
export function useSeeds() {
  const [seeds, setSeeds] = useState({ p1: null, p2: null });

  const next = !seeds.p1 ? 'p1' : !seeds.p2 ? 'p2' : null;

  const pick = useCallback(
    (point) => {
      if (next) setSeeds((s) => ({ ...s, [next]: point }));
    },
    [next]
  );

  /** Exchanges P1 and P2, for when the clicks came in the wrong order. */
  const swap = useCallback(() => setSeeds((s) => ({ p1: s.p2, p2: s.p1 })), []);

  const reset = useCallback(() => setSeeds({ p1: null, p2: null }), []);

  return { seeds, next, pick, swap, reset };
}
