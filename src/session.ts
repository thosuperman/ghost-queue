// Turn logic that does not touch the DOM: who you race, what you receive, how a run is scored.
import { seedRecords } from './bots';
import { Gift, callsign, nextChain, placeGift, scoreRun, validatePlacement, MAX_GIFTS_LEFT, GHOST_BONUS } from './gifts';
import { encodeInputs, decodeInputs } from './replay';
import { simulate, RUN_TICKS } from './sim';
import { Saved, RunRecord, addRecord, BoardEntry } from './store';

export function freshSaved(): Saved {
  const queue = seedRecords(4);
  const board: BoardEntry[] = queue.map((r) => ({ name: r.name, score: r.score, chain: r.chain })).sort((a, b) => b.score - a.score);
  return { version: 1, nextId: queue.length + 1, queue, board };
}

export function previous(d: Saved): RunRecord {
  return d.queue[d.queue.length - 1];
}

export interface Outcome {
  score: number;
  base: number;
  chain: number;
  prevChain: number;
  pickups: number;
  progress: number;
  beatGhost: boolean;
  ghostBonus: number;
  mult: number;
}

/** Score a finished input log against the previous stranger. Re-simulates, so it never trusts the live state. */
export function evaluate(prev: RunRecord, inputs: readonly number[]): Outcome {
  const fin = simulate(prev.left, inputs).final;
  const chain = nextChain(prev.chain, fin.pickups);
  const beat = fin.s > prev.s;
  const score = scoreRun(fin.s, chain, beat);
  const ghostBonus = beat ? GHOST_BONUS : 0;
  const mult = 1 + 0.25 * chain;
  return {
    score, base: Math.floor(Math.max(0, fin.s) / 10), chain, prevChain: prev.chain, pickups: fin.pickups,
    progress: fin.s, beatGhost: beat, ghostBonus, mult,
  };
}

/** Sensible gifts when the player does not place any (idle timeout or reset). */
export function defaultGifts(from: string, already: readonly Gift[] = []): Gift[] {
  const options: Gift[] = [
    { type: 'shield', u: 0.28, lat: 0, from },
    { type: 'charge', u: 0.58, lat: 0, from },
    { type: 'decoy', u: 0.8, lat: 0, from },
  ];
  let out = [...already];
  for (const g of options) {
    if (out.length >= MAX_GIFTS_LEFT) break;
    if (validatePlacement(out, g).ok) out = placeGift(out, g);
  }
  return out;
}

/** Store a completed turn and mark the previous stranger as helped if their gift was used. */
export function commitRun(d: Saved, prev: RunRecord, inputs: readonly number[], left: Gift[]): { saved: Saved; record: RunRecord; outcome: Outcome } {
  const outcome = evaluate(prev, inputs);
  const id = d.nextId;
  const name = callsign(id);
  const record: RunRecord = {
    id, name, seeded: false, inputs: encodeInputs(inputs.slice(0, RUN_TICKS)), gifts: prev.left,
    left: left.map((g) => ({ ...g, from: name })), chain: outcome.chain, score: outcome.score,
    s: outcome.progress, pickups: outcome.pickups, helped: 0,
  };
  const queue = d.queue.map((r) => (r.id === prev.id && outcome.pickups > 0 ? { ...r, helped: r.helped + 1 } : r));
  return { saved: addRecord({ ...d, queue }, record), record, outcome };
}

export function recordInputs(r: RunRecord): number[] {
  return decodeInputs(r.inputs);
}
