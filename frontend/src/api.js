export async function startJob(filename, targetColor, threshold, options = {}) {
  const hex = String(targetColor).replace(/^#/, '');
  const value = Math.trunc(threshold);

  if (USE_MOCKS) {
    await delay(300);
    const jobId = `mock-${crypto.randomUUID()}`;
    mockJobs.set(jobId, { filename, startedAt: Date.now(), options });
    return jobId;
  }

  const params = new URLSearchParams({ targetColor: hex, threshold: String(value) });

  // Thumb-war runs need both seeds. Without them this is the single-target
  // job, exactly as before, so nothing else is sent.
  const { p1Seed, p2Seed, pinHold, leadMargin } = options;
  if (p1Seed && p2Seed) {
    params.set('p1Seed', `${p1Seed.x},${p1Seed.y}`);
    params.set('p2Seed', `${p2Seed.x},${p2Seed.y}`);
    if (pinHold != null) params.set('pinHold', String(pinHold));
    if (leadMargin != null) params.set('leadMargin', String(leadMargin));
  }

  const res = await fetch(`/process/${encodeURIComponent(filename)}?${params}`, {
    method: 'POST',
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  const body = await res.json();
  return body.jobId;
}

/**
 * Where the tracker puts each thumb tip on one frame:
 *   {frame, seconds, merged, p1: {found, x, y, src}, p2: {found: false, src: 'MISSING'}}
 * A failed frame comes back as {frame, error}, which is thrown as an Error.
 * Mock mode returns P1 found and P2 covered, so both branches are exercised.
 */
export async function fetchPreview(filename, p1Seed, p2Seed) {
  if (USE_MOCKS) {
    await delay(300);
    return {
      frame: 0,
      seconds: 0,
      merged: true,
      p1: { found: true, x: p1Seed.x, y: Math.max(p1Seed.y - 40, 0), src: 'MERGED' },
      p2: { found: false, src: 'MISSING' },
    };
  }
  const params = new URLSearchParams({
    p1Seed: `${p1Seed.x},${p1Seed.y}`,
    p2Seed: `${p2Seed.x},${p2Seed.y}`,
  });
  const res = await fetch(`/preview/${encodeURIComponent(filename)}?${params}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body;
}