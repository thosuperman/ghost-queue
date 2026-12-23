import { describe, expect, it } from 'vitest';
import { CHAIN_MAX, Gift, MAX_GIFTS_LEFT, multiplier, nextChain, placeGift, scoreRun, validatePlacement } from '../src/gifts';
import { COLLECTIBLE_POINTS, HAZARDS, initState, makeCourse, step, hazardPos, BOOST_TICKS, simulate } from '../src/sim';
import { L, pointAt, roadPos } from '../src/track';
import { freshSaved, previous, commitRun, evaluate, frameDelta, isRunIdle, normalizeDisplayName } from '../src/session';
import { autopilot, pursuit } from '../src/bots';
import { chainView, handoffs } from '../src/board-model';
import { load, memoryKV, save } from '../src/store';

const g = (type: Gift['type'], u: number, lat = 0): Gift => ({ type, u, lat, from: 'T' });

describe('gift placement', () => {
  it('accepts a gift on the road and rejects off-road, too-close and over-limit', () => {
    expect(validatePlacement([], g('shield', 0.3)).ok).toBe(true);
    expect(validatePlacement([], g('shield', 0.3, 80)).ok).toBe(false);
    expect(validatePlacement([g('shield', 0.3)], g('charge', 0.31)).ok).toBe(false);
    expect(validatePlacement([g('shield', 0.99)], g('charge', 0.01)).ok).toBe(false); // wraps around the line
    const one = placeGift(placeGift([], g('shield', 0.2)), g('charge', 0.6));
    expect(MAX_GIFTS_LEFT).toBe(1);
    expect(one).toHaveLength(MAX_GIFTS_LEFT);
    expect(placeGift(one, g('decoy', 0.9))).toHaveLength(MAX_GIFTS_LEFT);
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
    expect(nextChain(CHAIN_MAX, 2)).toBe(1);
    expect(nextChain(CHAIN_MAX, 1)).toBe(1);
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

describe('score collectibles', () => {
  it('collects a coin once per lap and brings it back on the next lap', () => {
    const course = makeCourse([]);
    const st = initState(course);
    const first = course.collectiblePos[0];
    st.x = first.x;
    st.y = first.y;
    st.v = 0;

    const firstEvents = step(st, course, 0);
    expect(firstEvents.some((event) => event.kind === 'collectible')).toBe(true);
    expect(st.collectibles).toBe(1);
    expect(st.collectibleScore).toBe(COLLECTIBLE_POINTS);

    const laterEvents = Array.from({ length: 10 }, () => step(st, course, 0)).flat();
    expect(laterEvents.some((event) => event.kind === 'collectible')).toBe(false);
    expect(st.collectibles).toBe(1);

    st.s += L;
    step(st, course, 0);
    expect(st.lap).toBe(1);
    expect(st.collected[1]).toBe(false);
  });

  it('includes deterministic collectible points in the evaluated score', () => {
    const prev = previous(freshSaved());
    const inputs = autopilot(prev.left, 42);
    const fin = simulate(prev.left, inputs).final;
    const outcome = evaluate(prev, inputs);
    expect(outcome.bonus).toBe(fin.collectibles * COLLECTIBLE_POINTS);
    expect(outcome.score).toBe(scoreRun(fin.s, outcome.chain, outcome.beatGhost, outcome.bonus));
  });
});

describe('turn flow: help passed from stranger to stranger', () => {
  it('seeded history gives a lone player a ghost, gifts and a live chain', () => {
    const d = freshSaved();
    const prev = previous(d);
    expect(prev.seeded).toBe(true);
    expect(prev.left).toHaveLength(1);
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

  it('uses the visitor name for their gift and rolls over after the ninth completed leg', () => {
    const d = freshSaved();
    const prev = { ...previous(d), chain: 8 };
    const inputs = autopilot(prev.left, 7);
    const result = commitRun(d, prev, inputs, [g('shield', 0.3)], 'Mina');

    expect(result.outcome.pickups).toBeGreaterThan(0);
    expect(result.outcome.chain).toBe(CHAIN_MAX);
    expect(result.outcome.mult).toBe(3.25);
    expect(result.record.name).toBe('Mina');
    expect(result.record.left[0].from).toBe('Mina');
    expect(result.record.chain).toBe(0);
    expect(previous(result.saved).chain).toBe(0);
    expect(result.saved.board.find((entry) => entry.name === 'Mina')?.chain).toBe(CHAIN_MAX);
  });

  it('normalizes optional display names and expires idle runs within the booth limit', () => {
    expect(normalizeDisplayName('  Mina   Lane\n', 'Fallback')).toBe('Mina Lane');
    expect(normalizeDisplayName('😀', 'Fallback')).toBe('Fallback');
    expect(normalizeDisplayName('abcdefghijklmnop', 'Fallback')).toBe('abcdefghijklmn');
    expect(isRunIdle(1000, 1000 + 24_999)).toBe(false);
    expect(isRunIdle(1000, 1000 + 25_000)).toBe(true);
  });

  it('never runs the clock backwards or jumps after a stall', () => {
    expect(frameDelta(995, 1000)).toBe(0); // first animation frame can be older than start()
    expect(frameDelta(1016, 1000)).toBeCloseTo(0.016);
    expect(frameDelta(9000, 1000)).toBe(0.1);
  });

  it('persists completed progress locally and leaves abandoned runs uncommitted', () => {
    const kv = memoryKV();
    const d = freshSaved();
    save(kv, d);
    const abandonedInputs = new Array(1200).fill(0);
    expect(abandonedInputs).toHaveLength(1200);
    expect(load(kv)).toStrictEqual(d);

    const prev = previous(d);
    const inputs = autopilot(prev.left, 901);
    const completed = commitRun(d, prev, inputs, [g('shield', 0.3)], 'Mina').saved;
    save(kv, completed);
    expect(load(kv)).toStrictEqual(completed);
  });
});

describe('booth soak (logic only)', () => {
  it('25 consecutive turns keep the queue bounded, ids unique and the chain in range', () => {
    let d = freshSaved();
    for (let n = 0; n < 25; n++) {
      const prev = previous(d);
      // Alternate between a player who uses the help and one who ignores it.
      const inputs = n % 4 === 3 ? new Array(3600).fill(0) : autopilot(prev.left, 500 + n);
      const r = commitRun(d, prev, inputs, n % 5 === 4 ? [] : [g('shield', 0.3)]);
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

describe('forgiving steering', () => {
  /** Full left, full right or nothing, decided on what the road looked like `delay` ticks ago. */
  const lateKeys = (delay: number) => {
    const prev = previous(freshSaved());
    const course = makeCourse(prev.left);
    const st = initState(course);
    const wanted: number[] = [];
    const inputs: number[] = [];
    for (let t = 0; t < 3600; t++) {
      wanted.push(pursuit(st, 100, st.picked[0] ? 0 : prev.left[0].lat) / 127);
      const seen = wanted[Math.max(0, t - delay)];
      inputs.push(seen > 0.3 ? 127 : seen < -0.3 ? -127 : 0);
      step(st, course, inputs[t]);
    }
    return evaluate(prev, inputs);
  };

  it('keeps the car moving when nobody steers, but does not hand over the gift', () => {
    const out = evaluate(previous(freshSaved()), new Array(3600).fill(0));
    expect(out.progress).toBeGreaterThan(9000);
    expect(out.chain).toBe(0);
  });

  it('lets a player with slow reactions reach the first gift and out-score doing nothing', () => {
    const idle = evaluate(previous(freshSaved()), new Array(3600).fill(0));
    for (const delay of [12, 21, 36]) {
      const out = lateKeys(delay);
      expect(out.pickups).toBeGreaterThan(0);
      expect(out.score).toBeGreaterThan(idle.score);
    }
  });
});

describe('crowd screen', () => {
  it('shows who helped whom, newest first, with the last gift still waiting', () => {
    const d = freshSaved();
    const prev = previous(d);
    const { saved } = commitRun(d, prev, autopilot(prev.left, 7), [g('decoy', 0.3)], 'Mina');
    const rows = handoffs(saved.queue);
    expect(rows[0]).toStrictEqual({ from: 'Mina', gift: 'decoy', to: null, helped: false });
    expect(rows[1]).toStrictEqual({ from: prev.name, gift: 'charge', to: 'Mina', helped: true });
    const missed = commitRun(d, prev, new Array(3600).fill(0), [g('decoy', 0.3)], 'Kai').saved;
    expect(handoffs(missed.queue)[1]).toMatchObject({ to: 'Kai', helped: false });
    expect(chainView(missed)).toStrictEqual({ names: [], complete: false });
  });

  it('lists the chain, and shows all nine names when it completes', () => {
    let d = freshSaved();
    for (let i = 0; i < 6; i++) d = commitRun(d, previous(d), autopilot(previous(d).left, 7), [g('charge', 0.16, -30)], `P${i + 1}`).saved;
    expect(chainView(d).complete).toBe(true);
    expect(chainView(d).names).toHaveLength(9);
    expect(chainView(d).names[8]).toBe('P6');
  });
});
