// Deterministic fixed-step simulation. Given a course (the gifts available) and a list of
// steering inputs, the resulting frames are always identical.
import { Gift, MAX_LAT } from './gifts';
import { HALF_W, L, Pt, pointAt, project, roadPos } from './track';

export const TICKS_PER_SEC = 60;
export const DT = 1 / TICKS_PER_SEC;
export const RUN_SECONDS = 60;
export const RUN_TICKS = RUN_SECONDS * TICKS_PER_SEC;

/** Full steering points the car this far off the road's direction, in radians. */
export const STEER_ANGLE = 0.6;
/** How fast the car swings to that angle, in radians per second. */
const TURN = 5;
const CRUISE = 230;
const BOOST_SPEED = 400;
export const BOOST_TICKS = 150;
const PICKUP_R = 28;
const COIN_R = 24;
export const COLLECTIBLE_POINTS = 50;
export const HAZARD_R = 16;
const CAR_R = 14;
const WARP_FRAC = 0.14;
/** Scraping along a wall never drops the car below this speed, so a newcomer cannot get stuck. */
const SCRAPE_MIN = 130;

export interface Hazard {
  u: number;
  lat: number;
}
export const HAZARDS: Hazard[] = [
  { u: 0.12, lat: 14 }, { u: 0.31, lat: -14 }, { u: 0.47, lat: 12 }, { u: 0.66, lat: -12 }, { u: 0.83, lat: 10 },
];
export const hazardPos: Pt[] = HAZARDS.map((h) => roadPos(h.u, h.lat));
const COLLECTIBLE_LAYOUT = [
  { u: 0.045, lat: -28 }, { u: 0.22, lat: 28 }, { u: 0.4, lat: -28 },
  { u: 0.58, lat: 28 }, { u: 0.76, lat: -28 }, { u: 0.94, lat: 28 },
];

export interface Course {
  gifts: Gift[];
  giftPos: Pt[];
  collectiblePos: Pt[];
}
export function makeCourse(gifts: readonly Gift[]): Course {
  return {
    gifts: [...gifts],
    giftPos: gifts.map((g) => roadPos(g.u, Math.max(-MAX_LAT, Math.min(MAX_LAT, g.lat)))),
    collectiblePos: COLLECTIBLE_LAYOUT.map((c) => roadPos(c.u, c.lat)),
  };
}

export interface SimState {
  tick: number;
  x: number;
  y: number;
  h: number;
  v: number;
  /** Unwrapped progress along the track in pixels. */
  s: number;
  /** Segment index hint for projection. */
  seg: number;
  lat: number;
  boost: number;
  shield: boolean;
  hitCd: number;
  stun: number;
  picked: boolean[];
  /** Coins taken on the current lap; they come back on the next one. */
  collected: boolean[];
  lap: number;
  hazOff: boolean[];
  pickups: number;
  collectibles: number;
  collectibleScore: number;
  hits: number;
}

export type SimEvent =
  | { kind: 'gift'; index: number }
  | { kind: 'collectible'; index: number }
  | { kind: 'wall' }
  | { kind: 'hazard'; index: number }
  | { kind: 'block' }
  | { kind: 'warp' }
  | { kind: 'decoy'; removed: number[] };

export interface Frame {
  x: number;
  y: number;
  h: number;
  s: number;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function initState(course: Course): SimState {
  const p = pointAt(0);
  return {
    tick: 0, x: p.x, y: p.y, h: Math.atan2(p.ty, p.tx), v: 0, s: 0, seg: 0, lat: 0,
    boost: 0, shield: false, hitCd: 0, stun: 0,
    picked: course.gifts.map(() => false), collected: course.collectiblePos.map(() => false), lap: 0,
    hazOff: HAZARDS.map(() => false), pickups: 0, collectibles: 0, collectibleScore: 0, hits: 0,
  };
}

export function snapshot(st: SimState): Frame {
  return { x: st.x, y: st.y, h: st.h, s: st.s };
}

function crash(st: SimState, ev: SimEvent[], kind: 'wall' | 'hazard', index = 0): void {
  st.hitCd = 30;
  if (st.shield) {
    st.shield = false;
    ev.push({ kind: 'block' });
    return;
  }
  st.hits++;
  st.v *= kind === 'wall' ? 0.75 : 0.35;
  if (kind === 'hazard') st.stun = 20;
  ev.push(kind === 'wall' ? { kind: 'wall' } : { kind: 'hazard', index });
}

/** Advance one tick. steerInt is an integer in [-127, 127]. Mutates the state. */
export function step(st: SimState, course: Course, steerInt: number): SimEvent[] {
  const ev: SimEvent[] = [];
  const steer = Math.max(-127, Math.min(127, Math.trunc(steerInt))) / 127;
  if (st.boost > 0) st.boost--;
  if (st.stun > 0) st.stun--;
  if (st.hitCd > 0) st.hitCd--;

  // Steering drifts the car across the road; letting go straightens it. The road's own bends need no input.
  const road = pointAt(st.s);
  const turn = wrapAngle(Math.atan2(road.ty, road.tx) + steer * STEER_ANGLE - st.h);
  st.h = wrapAngle(st.h + Math.max(-TURN * DT, Math.min(TURN * DT, turn)));
  const target = st.stun > 0 ? 110 : st.boost > 0 ? BOOST_SPEED : CRUISE;
  st.v += Math.max(-300 * DT, Math.min(260 * DT, target - st.v));
  st.x += Math.cos(st.h) * st.v * DT;
  st.y += Math.sin(st.h) * st.v * DT;

  const before = st.s;
  const pr = project(st.x, st.y, st.seg);
  let d = pr.s - (((before % L) + L) % L);
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  st.s = before + d;
  st.seg = pr.i;
  st.lat = pr.lat;

  if (Math.abs(pr.lat) > HALF_W) {
    const side = Math.sign(pr.lat);
    const c = pointAt(pr.s);
    st.x = c.x + c.nx * HALF_W * side;
    st.y = c.y + c.ny * HALF_W * side;
    st.lat = HALF_W * side;
    st.h = wrapAngle(st.h + wrapAngle(Math.atan2(c.ty, c.tx) - st.h) * 0.35);
    if (st.hitCd === 0) crash(st, ev, 'wall');
    else if (st.v > SCRAPE_MIN) st.v *= 0.985;
  }

  for (let i = 0; i < hazardPos.length; i++) {
    if (st.hazOff[i] || st.hitCd > 0) continue;
    if (Math.hypot(st.x - hazardPos[i].x, st.y - hazardPos[i].y) < HAZARD_R + CAR_R) crash(st, ev, 'hazard', i);
  }

  for (let i = 0; i < course.gifts.length; i++) {
    if (st.picked[i]) continue;
    const gp = course.giftPos[i];
    if (Math.hypot(st.x - gp.x, st.y - gp.y) >= PICKUP_R) continue;
    st.picked[i] = true;
    st.pickups++;
    ev.push({ kind: 'gift', index: i });
    applyGift(st, course.gifts[i].type, ev);
  }
  const lap = Math.floor(st.s / L);
  if (lap > st.lap) {
    st.lap = lap;
    st.collected.fill(false);
  }
  for (let i = 0; i < course.collectiblePos.length; i++) {
    if (st.collected[i]) continue;
    const cp = course.collectiblePos[i];
    if (Math.hypot(st.x - cp.x, st.y - cp.y) >= COIN_R) continue;
    st.collected[i] = true;
    st.collectibles++;
    st.collectibleScore += COLLECTIBLE_POINTS;
    ev.push({ kind: 'collectible', index: i });
  }
  st.tick++;
  return ev;
}

function applyGift(st: SimState, type: Gift['type'], ev: SimEvent[]): void {
  if (type === 'shield') st.shield = true;
  else if (type === 'charge') st.boost = BOOST_TICKS;
  else if (type === 'shortcut') {
    const jump = WARP_FRAC * L;
    const cur = ((st.s % L) + L) % L;
    const lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, st.lat));
    const p = pointAt(cur + jump);
    st.x = p.x + p.nx * lat;
    st.y = p.y + p.ny * lat;
    st.h = Math.atan2(p.ty, p.tx);
    st.s += jump;
    st.seg = project(st.x, st.y, -1).i;
    ev.push({ kind: 'warp' });
  } else {
    const cur = ((st.s % L) + L) % L;
    const ahead = HAZARDS.map((h, i) => ({ i, d: (((h.u * L - cur) % L) + L) % L }))
      .filter((o) => !st.hazOff[o.i])
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .map((o) => o.i);
    for (const i of ahead) st.hazOff[i] = true;
    ev.push({ kind: 'decoy', removed: ahead });
  }
}

export function clampInputs(inputs: readonly number[]): number[] {
  return inputs.slice(0, RUN_TICKS);
}

export interface RunResult {
  frames: Frame[];
  final: SimState;
}

/** Full replay of a run from its recorded inputs. frames[0] is the start; frames[n] is after n ticks. */
export function simulate(gifts: readonly Gift[], inputs: readonly number[]): RunResult {
  const course = makeCourse(gifts);
  const st = initState(course);
  const frames: Frame[] = [snapshot(st)];
  for (const inp of clampInputs(inputs)) {
    step(st, course, inp);
    frames.push(snapshot(st));
  }
  return { frames, final: st };
}
