// Turn logic that does not touch the DOM: who you race, what you receive, how a run is scored.
import { seedRecords } from './bots';
import { CHAIN_MAX, Gift, callsign, nextChain, placeGift, scoreRun, validatePlacement, MAX_GIFTS_LEFT, GHOST_BONUS } from './gifts';
import { encodeInputs } from './replay';
import { simulate, RUN_TICKS } from './sim';
import { Saved, RunRecord, addRecord, BoardEntry } from './store';

export const RUN_IDLE_MS = 25_000;

export function isRunIdle(lastActivityMs: number, nowMs: number): boolean {
  return nowMs - lastActivityMs >= RUN_IDLE_MS;
}

/**
 * Seconds since the last frame, kept in 0..0.1. The first animation frame can carry a timestamp
 * slightly older than performance.now(), so the raw difference can be negative.
 */
export function frameDelta(nowMs: number, lastMs: number): number {
  return Math.max(0, Math.min(0.1, (nowMs - lastMs) / 1000));
}

export function normalizeDisplayName(value: string | undefined, fallback: string): string {
  const cleaned = (value ?? '')
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .trim()
    .replace(/\s+/g, ' ');
  return Array.from(cleaned).slice(0, 14).join('').trim() || fallback;
}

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
  collectibles: number;
  bonus: number;
}

/** Score a finished input log against the previous stranger. Re-simulates, so it never trusts the live state. */
export function evaluate(prev: RunRecord, inputs: readonly number[]): Outcome {
  const fin = simulate(prev.left, inputs).final;
  const chain = nextChain(prev.chain, fin.pickups);
  const beat = fin.s > prev.s;
  const bonus = fin.collectibleScore;
  const score = scoreRun(fin.s, chain, beat, bonus);
  const ghostBonus = beat ? GHOST_BONUS : 0;
  const mult = 1 + 0.25 * chain;
  return {
    score, base: Math.floor(Math.max(0, fin.s) / 10), chain, prevChain: prev.chain, pickups: fin.pickups,
    progress: fin.s, beatGhost: beat, ghostBonus, mult, collectibles: fin.collectibles, bonus,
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
export function commitRun(d: Saved, prev: RunRecord, inputs: readonly number[], left: Gift[], displayName?: string): { saved: Saved; record: RunRecord; outcome: Outcome } {
  const outcome = evaluate(prev, inputs);
  const id = d.nextId;
  const name = normalizeDisplayName(displayName, callsign(id));
  const giftsLeft = (left.length > 0 ? left : defaultGifts(name)).slice(0, MAX_GIFTS_LEFT);
  const record: RunRecord = {
    id, name, seeded: false, inputs: encodeInputs(inputs.slice(0, RUN_TICKS)), gifts: prev.left,
    left: giftsLeft.map((g) => ({ ...g, from: name })),
    chain: outcome.chain === CHAIN_MAX ? 0 : outcome.chain, score: outcome.score,
    s: outcome.progress, pickups: outcome.pickups, helped: 0,
  };
  const queue = d.queue.map((r) => (r.id === prev.id && outcome.pickups > 0 ? { ...r, helped: r.helped + 1 } : r));
  return { saved: addRecord({ ...d, queue }, record, outcome.chain), record, outcome };
}
