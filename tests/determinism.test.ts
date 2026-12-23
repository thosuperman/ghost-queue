import { describe, expect, it } from 'vitest';
import { autopilot, seedRecords } from '../src/bots';
import { Gift } from '../src/gifts';
import { decodeInputs, encodeInputs } from '../src/replay';
import { RUN_TICKS, initState, makeCourse, simulate, step } from '../src/sim';

const gifts: Gift[] = [
  { type: 'charge', u: 0.2, lat: -8, from: 'A' },
  { type: 'shield', u: 0.4, lat: 8, from: 'A' },
];

describe('ghost determinism', () => {
  const inputs = autopilot(gifts, 42);

  it('same input log replays to identical frames, frame by frame', () => {
    const a = simulate(gifts, inputs).frames;
    const b = simulate(gifts, inputs).frames;
    expect(a.length).toBe(RUN_TICKS + 1);
    for (let i = 0; i < a.length; i++) expect(b[i]).toStrictEqual(a[i]);
  });

  it('survives encode/decode of the stored log', () => {
    const round = decodeInputs(encodeInputs(inputs));
    expect(round).toStrictEqual(inputs);
    const a = simulate(gifts, inputs).frames;
    const b = simulate(gifts, round).frames;
    expect(b).toStrictEqual(a);
  });

  it('a different input log gives a different replay', () => {
    const other = inputs.map((v, i) => (i > 600 && i < 700 ? 127 : v));
    expect(simulate(gifts, other).frames[1200]).not.toStrictEqual(simulate(gifts, inputs).frames[1200]);
  });

  it('autopilot itself is reproducible and stays mostly on the road', () => {
    expect(autopilot(gifts, 42)).toStrictEqual(inputs);
    const fin = simulate(gifts, inputs).final;
    expect(fin.s).toBeGreaterThan(8000);
    expect(fin.hits).toBeLessThan(6);
  });

  it('reaches the first seeded gift within the first 20 seconds', () => {
    const seededGift = seedRecords(4)[3].left;
    const course = makeCourse(seededGift);
    const state = initState(course);
    const seededInputs = autopilot(seededGift, 42);
    let firstGiftTick = -1;
    for (let tick = 0; tick < 20 * 60; tick++) {
      const events = step(state, course, seededInputs[tick]);
      if (events.some((event) => event.kind === 'gift')) { firstGiftTick = tick; break; }
    }
    expect(firstGiftTick).toBeGreaterThanOrEqual(0);
    expect(firstGiftTick).toBeLessThan(20 * 60);
  });
});
