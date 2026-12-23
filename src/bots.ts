// Seeded stand-ins for earlier strangers, so a lone player always races a ghost and finds gifts.
import { callsign, Gift, nextChain, scoreRun } from './gifts';
import { simulate, initState, makeCourse, step, RUN_TICKS, STEER_ANGLE, SimState, HAZARDS } from './sim';
import { L, pointAt } from './track';
import { encodeInputs } from './replay';
import type { RunRecord } from './store';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Steering input that aims at a point `look` px ahead on the road, `aim` px off the centre line. */
export function pursuit(st: SimState, look: number, aim: number): number {
  const p = pointAt(st.s + look);
  const here = pointAt(st.s);
  const diff = Math.atan2(p.y + p.ny * aim - st.y, p.x + p.nx * aim - st.x) - Math.atan2(here.ty, here.tx);
  const wrapped = Math.atan2(Math.sin(diff), Math.cos(diff));
  return Math.round(Math.max(-1, Math.min(1, wrapped / STEER_ANGLE)) * 127) | 0;
}

/**
 * Deterministic autopilot: same gifts and seed always give the same input log.
 * `slips` is how many times in the run it oversteers for a moment, like a first-time player.
 */
export function autopilot(gifts: readonly Gift[], seed: number, skill = 1, slips = 0): number[] {
  const rnd = mulberry32(seed);
  const course = makeCourse(gifts);
  const st = initState(course);
  const inputs: number[] = [];
  let off = 0;
  const look = 70 + 30 * skill;
  for (let t = 0; t < RUN_TICKS; t++) {
    off = Math.max(-12, Math.min(12, off + (rnd() - 0.5) * 1.2));
    // Wander toward the nearest unpicked gift so seeded chains stay alive.
    let aim = off;
    let bestD = 260;
    for (let i = 0; i < gifts.length; i++) {
      if (st.picked[i]) continue;
      const d = Math.hypot(course.giftPos[i].x - st.x, course.giftPos[i].y - st.y);
      if (d < bestD) {
        bestD = d;
        aim = gifts[i].lat;
      }
    }
    // Dodge hazards that are close ahead (hazards a decoy removed are ignored).
    const cur = ((st.s % L) + L) % L;
    for (let i = 0; i < HAZARDS.length; i++) {
      if (st.hazOff[i]) continue;
      const ahead = (((HAZARDS[i].u * L - cur) % L) + L) % L;
      if (ahead < 190) aim = -Math.sign(HAZARDS[i].lat) * 30;
    }
    const slipping = slips > 0 && t > 300 && t % Math.floor(RUN_TICKS / slips) < SLIP_TICKS;
    const inp = slipping ? 127 : pursuit(st, look, aim);
    inputs.push(inp);
    step(st, course, inp);
  }
  return inputs;
}

/** Length of one oversteer, in ticks. */
const SLIP_TICKS = 90;

const SEED_PLACEMENTS: Array<Array<[Gift['type'], number, number]>> = [
  [['charge', 0.2, -8]],
  [['decoy', 0.25, 6]],
  [['shield', 0.3, -6]],
  [['charge', 0.16, -30]],
];

/** Enough mistakes that a first-time player can finish ahead of the seeded ghosts. */
const SEED_SLIPS = 20;

/** Build the seeded history: strangers 1..count, each using the previous one's gifts. */
export function seedRecords(count = 4): RunRecord[] {
  const out: RunRecord[] = [];
  let prevGifts: Gift[] = [];
  let prevChain = 0;
  let prevS = 0;
  for (let id = 1; id <= count; id++) {
    const name = callsign(id);
    const inputs = autopilot(prevGifts, 1000 + id, 0.6 + (id % 3) * 0.2, SEED_SLIPS);
    const res = simulate(prevGifts, inputs).final;
    const chain = nextChain(prevChain, res.pickups);
    const left: Gift[] = SEED_PLACEMENTS[(id - 1) % SEED_PLACEMENTS.length].map(([type, u, lat]) => ({ type, u, lat, from: name }));
    out.push({
      id, name, seeded: true, inputs: encodeInputs(inputs), gifts: prevGifts, left, chain,
      score: scoreRun(res.s, chain, res.s > prevS), s: res.s, pickups: res.pickups, helped: id < count ? 1 : 0,
    });
    prevGifts = left;
    prevChain = chain;
    prevS = res.s;
  }
  return out;
}
