import { useCallback, useRef, useState } from 'react';
import { fetchSampleColor } from '../api.js';

/**
 * The two seed clicks. The first click is P1, the second is P2, and after that
 * nothing more is picked until reset. Each click also asks /sample for the
 * color under it, so the user sees what skin tone they marked.
 *
 * The seed is stored immediately and the color arrives later; if the user
 * resets while a lookup is in flight, the late answer is ignored. One instance
 * per video: mount the component that calls this with key={filename}.
 */
export function useSeeds(filename) {
  const [seeds, setSeeds] = useState({ p1: null, p2: null });
  const [colors, setColors] = useState({ p1: null, p2: null });
  const [error, setError] = useState(null);
  const generation = useRef(0);

  const next = !seeds.p1 ? 'p1' : !seeds.p2 ? 'p2' : null;

  const pick = useCallback(
    async (point) => {
      if (!next) return;
      const who = next;
      const gen = generation.current;
      setSeeds((s) => ({ ...s, [who]: point }));
      setError(null);
      try {
        const color = await fetchSampleColor(filename, point.x, point.y);
        if (gen === generation.current) setColors((c) => ({ ...c, [who]: color }));
      } catch (e) {
        if (gen === generation.current) setError(e.message);
      }
    },
    [filename, next]
  );

  /** Exchanges P1 and P2, colors included, for when the clicks came in the wrong order. */
  const swap = useCallback(() => {
    setSeeds((s) => ({ p1: s.p2, p2: s.p1 }));
    setColors((c) => ({ p1: c.p2, p2: c.p1 }));
  }, []);

  const reset = useCallback(() => {
    generation.current += 1;
    setSeeds({ p1: null, p2: null });
    setColors({ p1: null, p2: null });
    setError(null);
  }, []);

  return { seeds, colors, next, error, pick, swap, reset };
}