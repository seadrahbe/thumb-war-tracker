import sampleTracksCsv from './fixtures/sample-tracks.csv?raw';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/** Fetches a finished job's CSV as text. Mock mode returns the wave-0 sample. */
export async function fetchTracksCsv(resultUrl) {
  if (USE_MOCKS) {
    await delay(200);
    return sampleTracksCsv;
  }
  const res = await fetch(resultUrl);
  if (!res.ok) throw new Error(`Could not load results (${res.status})`);
  return res.text();
}

console.log('VITE_USE_MOCKS =', JSON.stringify(import.meta.env.VITE_USE_MOCKS));

function mockCanvas() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 360;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b2a3a';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#e53935';
  ctx.beginPath();
  ctx.arc(220, 180, 80, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#43a047';
  ctx.fillRect(380, 110, 140, 140);
  return c;
}

function mockThumbnail() {
  return mockCanvas().toDataURL('image/jpeg');
}

/**
 * The color of one pixel of a video's first frame, as bare RRGGBB (no "#").
 * x and y are full-frame pixels. Backs the seed picker's color readout.
 */
export async function fetchSampleColor(filename, x, y) {
  if (USE_MOCKS) {
    await delay(150);
    const [r, g, b] = mockCanvas().getContext('2d').getImageData(x, y, 1, 1).data;
    return [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const params = new URLSearchParams({ x: String(x), y: String(y) });
  const res = await fetch(`/sample/${encodeURIComponent(filename)}?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  const body = await res.json();
  return body.color;
}


export async function fetchVideos() {
  if (USE_MOCKS) {
    await delay(400);
    return ['demo.mov'];
  }
  const res = await fetch('/api/videos');
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export function thumbnailUrl(filename) {
  return USE_MOCKS ? mockThumbnail() : `/thumbnail/${encodeURIComponent(filename)}`;
}

// ---------------------------------------------------------------------------
// Job submission and tracking (steps 4 and 5).
//
//   POST /process/{filename}?targetColor=<hex>&threshold=<int>
//        -> 202 {"jobId": "..."}
//   GET  /process/{jobId}/status
//        -> {"status":"processing"}
//         | {"status":"done","result":"/api/results/intro.mp4.csv"}
//         | {"status":"error","error":"..."}
//
// Errors come back as {"error": "message"}, same as fetchVideos above.
// ---------------------------------------------------------------------------

/** In-memory job table for mock mode, standing in for the server's map. */
const mockJobs = new Map();
const MOCK_JOB_MS = 4000;

/**
 * Starts a processing job and returns its id.
 *
 * options: {p1Seed, p2Seed, pinHold, leadMargin}. With both seeds this is a
 * thumb-war run; without them only targetColor and threshold are sent.
 *
 * targetColor must be BARE six-digit hex with NO leading "#". The server
 * rejects a "#" with a 400, because the processor calls
 * Integer.parseInt(hex, 16) on it. <input type="color"> always produces
 * "#rrggbb", so the "#" is stripped here where no caller can forget.
 */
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
 * Reads a job's current status. An unknown id is a 404 -- job state lives in
 * memory on the server, so a restart loses it.
 */
export async function fetchJobStatus(jobId) {
  if (USE_MOCKS) {
    await delay(200);
    const job = mockJobs.get(jobId);
    if (!job) throw new Error('Job ID not found');
    if (Date.now() - job.startedAt < MOCK_JOB_MS) return { status: 'processing' };
    return { status: 'done', result: `/api/results/${job.filename}.csv` };
  }

  const res = await fetch(`/process/${encodeURIComponent(jobId)}/status`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json();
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

// ---------------------------------------------------------------------------
// Uploads.
//
//   POST /api/uploads   multipart field "file" -> 201 {filename, original, sizeBytes, uploadedAt}
//   GET  /api/uploads   -> this session's uploads, newest first
//
// An upload is private to this browser session (the server's session cookie):
// only this session can list, preview or process it, and the server deletes
// it when the session ends. It is saved under `filename`, which may differ
// from the name the file had (unsafe characters are replaced, and a clash
// gets -1, -2, ...). Results are private too, at /api/results/{name}.csv.
// ---------------------------------------------------------------------------

/** Mock mode's stand-in for the server session. */
const mockUploads = [];

/**
 * Uploads one video. onProgress(fraction 0..1) is called as bytes go out.
 * XMLHttpRequest rather than fetch, because fetch cannot report upload progress.
 */
export function uploadVideo(file, onProgress = () => {}) {
  if (USE_MOCKS) {
    return (async () => {
      for (let i = 1; i <= 5; i++) {
        await delay(150);
        onProgress(i / 5);
      }
      const record = {
        filename: file.name.replace(/[^A-Za-z0-9._-]/g, '_'),
        original: file.name,
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
      };
      mockUploads.push(record);
      return record;
    })();
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      const body = xhr.response ?? {};
      if (xhr.status >= 200 && xhr.status < 300) resolve(body);
      else reject(new Error(body.error ?? `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error('Upload failed: could not reach the server.'));
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

/** The videos uploaded in this browser session, newest first. */
export async function fetchSessionUploads() {
  if (USE_MOCKS) {
    await delay(200);
    return [...mockUploads].reverse();
  }
  const res = await fetch('/api/uploads');
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json();
}
