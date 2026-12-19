// The one shipped track: a closed loop built from a Catmull-Rom spline. Original layout.

export interface Pt {
  x: number;
  y: number;
}
export const W = 1280;
export const H = 720;
export const HALF_W = 46;

const WP: Pt[] = [
  { x: 200, y: 360 }, { x: 230, y: 200 }, { x: 400, y: 130 }, { x: 640, y: 170 },
  { x: 860, y: 120 }, { x: 1060, y: 190 }, { x: 1110, y: 360 }, { x: 1040, y: 540 },
  { x: 840, y: 600 }, { x: 640, y: 560 }, { x: 430, y: 610 }, { x: 260, y: 540 },
];
const SAMPLES = 24;

function cr(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

export const pts: Pt[] = [];
for (let i = 0; i < WP.length; i++) {
  const p0 = WP[(i + WP.length - 1) % WP.length];
  const p1 = WP[i];
  const p2 = WP[(i + 1) % WP.length];
  const p3 = WP[(i + 2) % WP.length];
  for (let k = 0; k < SAMPLES; k++) {
    const t = k / SAMPLES;
    pts.push({ x: cr(p0.x, p1.x, p2.x, p3.x, t), y: cr(p0.y, p1.y, p2.y, p3.y, t) });
  }
}
export const N = pts.length;
export const cum: number[] = [0];
export const tx: number[] = [];
export const ty: number[] = [];
for (let i = 0; i < N; i++) {
  const a = pts[i];
  const b = pts[(i + 1) % N];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  cum.push(cum[i] + len);
  tx.push((b.x - a.x) / len);
  ty.push((b.y - a.y) / len);
}
export const L = cum[N];

export interface TrackPoint {
  x: number;
  y: number;
  /** Unit tangent (direction of travel). */
  tx: number;
  ty: number;
  /** Unit normal, to the left of travel. */
  nx: number;
  ny: number;
}

function segmentAt(s: number): number {
  let lo = 0;
  let hi = N - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= s) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function pointAt(sIn: number): TrackPoint {
  const s = ((sIn % L) + L) % L;
  const i = segmentAt(s);
  const a = pts[i];
  const b = pts[(i + 1) % N];
  const t = (s - cum[i]) / (cum[i + 1] - cum[i]);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tx: tx[i], ty: ty[i], nx: ty[i], ny: -tx[i] };
}

export interface Projection {
  i: number;
  /** Arc position in [0, L). */
  s: number;
  /** Signed lateral offset, positive to the left of travel. */
  lat: number;
}

/** Nearest centre-line point. With a hint segment, only a local window is searched. */
export function project(x: number, y: number, hint: number): Projection {
  const from = hint < 0 ? 0 : -10;
  const to = hint < 0 ? N - 1 : 10;
  let best = Infinity;
  let bi = 0;
  let bt = 0;
  for (let k = from; k <= to; k++) {
    const i = hint < 0 ? k : (hint + k + N) % N;
    const a = pts[i];
    const dx = x - a.x;
    const dy = y - a.y;
    const segLen = cum[i + 1] - cum[i];
    const t = Math.max(0, Math.min(1, (dx * tx[i] + dy * ty[i]) / segLen));
    const px = a.x + tx[i] * segLen * t;
    const py = a.y + ty[i] * segLen * t;
    const d2 = (x - px) ** 2 + (y - py) ** 2;
    if (d2 < best) {
      best = d2;
      bi = i;
      bt = t;
    }
  }
  const segLen = cum[bi + 1] - cum[bi];
  const px = pts[bi].x + tx[bi] * segLen * bt;
  const py = pts[bi].y + ty[bi] * segLen * bt;
  return { i: bi, s: cum[bi] + segLen * bt, lat: (x - px) * ty[bi] + (y - py) * -tx[bi] };
}

/** World position of a point on the road given lap fraction and lateral offset. */
export function roadPos(u: number, lat: number): Pt {
  const p = pointAt(u * L);
  return { x: p.x + p.nx * lat, y: p.y + p.ny * lat };
}

/** Lap fraction and lateral offset nearest a world point (for placing gifts with the mouse). */
export function nearestRoad(x: number, y: number): { u: number; lat: number } {
  const p = project(x, y, -1);
  return { u: p.s / L, lat: p.lat };
}
