import { describe, expect, it } from 'vitest';
import { CHAIN_MAX, Gift, MAX_GIFTS_LEFT, multiplier, nextChain, placeGift, scoreRun, validatePlacement } from '../src/gifts';
import { HAZARDS, initState, makeCourse, step, hazardPos, BOOST_TICKS } from '../src/sim';
import { L, pointAt, roadPos } from '../src/track';
import { freshSaved, previous, commitRun, evaluate } from '../src/session';
import { autopilot, pursuit } from '../src/bots';

const g = (type: Gift['type'], u: number, lat = 0): Gift => ({ type, u, lat, from: 'T' });

describe('gift placement', () => {
  it('accepts a gift on the road and rejects off-road, too-close and over-limit', () => {
    expect(validatePlacement([], g('shield', 0.3)).ok).toBe(true);
    expect(validatePlacement([], g('shield', 0.3, 80)).ok).toBe(false);
    expect(validatePlacement([g('shield', 0.3)], g('charge', 0.31)).ok).toBe(false);
    expect(validatePlacement([g('shield', 0.99)], g('charge', 0.01)).ok).toBe(false); // wraps around the line
    const two = placeGift(placeGift([], g('shield', 0.2)), g('charge', 0.6));
    expect(two).toHaveLength(MAX_GIFTS_LEFT);
    expect(placeGift(two, g('decoy', 0.9))).toHaveLength(MAX_GIFTS_LEFT);
  });
  it('placeGift never mutates its input', () => {
    const base: Gift[] = [];
    placeGift(base, g('shield', 0.2));
    expect(base).toHaveLength(0);
  });
});

describe('chain and score', () => {
  it('chain grows only when a gift was picked up, breaks otherwise, caps at nine', () => {
    expect(nextChain(3, 1)).toBe(4);
    expect(nextChain(3, 0)).toBe(0);
    expect(nextChain(CHAIN_MAX, 2)).toBe(CHAIN_MAX);
  });
  it('multiplier and score', () => {
    expect(multiplier(0)).toBe(1);
    expect(multiplier(9)).toBe(3.25);
    expect(scoreRun(1000, 4, false)).toBe(200);
    expect(scoreRun(1000, 0, true)).toBe(400);
  });
});

function runUntil(gifts: Gift[], ticks: number) {
  const c = makeCourse(gifts);
  const st = initState(c);
  const ev = [];
  for (let i = 0; i < ticks; i++) ev.push(...step(st, c, pursuit(st, 90, 0)));
  return { st, ev, c };
}

describe('gift pickup in the sim', () => {
  // Drive straight from the start line through the first stretch: place a gift just ahead.
  const ahead = (type: Gift['type']) => g(type, 0.02);

  it('a gift ahead is picked up exactly once and consumed for the run', () => {
    const { st, ev } = runUntil([ahead('shield')], 120);
    expect(ev.filter((e) => e.kind === 'gift')).toHaveLength(1);
    expect(st.picked[0]).toBe(true);
    expect(st.pickups).toBe(1);
  });
  it('shield absorbs the next crash, then is gone', () => {
    const c = makeCourse([ahead('shield')]);
    const st = initState(c);
    for (let i = 0; i < 40; i++) step(st, c, pursuit(st, 90, 0));
    expect(st.shield).toBe(true);
    // Place the car on a hazard.
    st.x = hazardPos[0].x; st.y = hazardPos[0].y; st.hitCd = 0;
    const ev = step(st, c, 0);
    expect(ev.some((e) => e.kind === 'block')).toBe(true);
    expect(st.shield).toBe(false);
    expect(st.hits).toBe(0);
  });
  it('without a shield a hazard slows and counts a hit', () => {
    const c = makeCourse([]);
    const st = initState(c);
    for (let i = 0; i < 60; i++) step(st, c, pursuit(st, 90, 0));
    const v = st.v;
    st.x = hazardPos[0].x; st.y = hazardPos[0].y; st.hitCd = 0;
    step(st, c, 0);
    expect(st.hits).toBe(1);
    expect(st.v).toBeLessThan(v * 0.5);
  });
  it('charge pad boosts', () => {
    const { st } = runUntil([ahead('charge')], 60);
    expect(st.boost).toBeGreaterThan(0);
    expect(st.boost).toBeLessThanOrEqual(BOOST_TICKS);
    expect(st.v).toBeGreaterThan(250);
  });
  it('skip gate jumps progress ahead along the road', () => {
    const base = runUntil([], 100).st.s;
    const { st, ev } = runUntil([ahead('shortcut')], 100);
    expect(ev.some((e) => e.kind === 'warp')).toBe(true);
    expect(st.s - base).toBeGreaterThan(0.12 * L);
    const p = pointAt(st.s);
    expect(Math.hypot(st.x - p.x, st.y - p.y)).toBeLessThan(60);
  });
  it('decoy removes the two nearest hazards ahead', () => {
    const { st } = runUntil([ahead('decoy')], 100);
    expect(st.hazOff.filter(Boolean)).toHaveLength(2);
    expect(st.hazOff[0]).toBe(true);
    expect(st.hazOff[1]).toBe(true);
    expect(HAZARDS.length).toBe(5);
  });
  it('gift world position sits on the road at its lap fraction', () => {
    const c = makeCourse([g('shield', 0.5, 10)]);
    const p = roadPos(0.5, 10);
    expect(c.giftPos[0]).toStrictEqual(p);
  });
});

describe('turn flow: help passed from stranger to stranger', () => {
  it('seeded history gives a lone player a ghost, gifts and a live chain', () => {
    const d = freshSaved();
    const prev = previous(d);
    expect(prev.seeded).toBe(true);
    expect(prev.left).toHaveLength(2);
    expect(prev.chain).toBeGreaterThan(0);
  });
  it('using the previous stranger\'s gift extends the chain; ignoring it breaks the chain', () => {
    const d = freshSaved();
    const prev = previous(d);
    const good = autopilot(prev.left, 7);
    const a = commitRun(d, prev, good, [g('shield', 0.3)]);
    expect(a.outcome.pickups).toBeGreaterThan(0);
    expect(a.outcome.chain).toBe(Math.min(9, prev.chain + 1));
    expect(a.saved.queue.find((r) => r.id === prev.id)!.helped).toBe(prev.helped + 1);
    expect(previous(a.saved).id).toBe(a.record.id);
    expect(previous(a.saved).left[0].from).toBe(a.record.name);

    const idle = new Array(3600).fill(0);
    expect(evaluate(prev, idle).chain).toBe(0);
  });
});

describe('booth soak (logic only)', () => {
  it('25 consecutive turns keep the queue bounded, ids unique and the chain in range', () => {
    let d = freshSaved();
    for (let n = 0; n < 25; n++) {
      const prev = previous(d);
      // Alternate between a player who uses the help and one who ignores it.
      const inputs = n % 4 === 3 ? new Array(3600).fill(0) : autopilot(prev.left, 500 + n);
      const r = commitRun(d, prev, inputs, n % 5 === 4 ? [] : [g('shield', 0.3), g('charge', 0.6)]);
      d = r.saved;
      expect(r.outcome.chain).toBeGreaterThanOrEqual(0);
      expect(r.outcome.chain).toBeLessThanOrEqual(CHAIN_MAX);
    }
    expect(d.queue.length).toBeLessThanOrEqual(12);
    expect(new Set(d.queue.map((q) => q.id)).size).toBe(d.queue.length);
    expect(d.board.length).toBeLessThanOrEqual(10);
    expect(d.nextId).toBe(5 + 25);
  });
});
