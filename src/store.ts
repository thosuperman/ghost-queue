// Offline persistence: the queue of recent runs and a small local leaderboard.
import type { Gift } from './gifts';

export interface RunRecord {
  id: number;
  name: string;
  seeded: boolean;
  /** Run-length encoded input log. */
  inputs: string;
  /** Gifts this runner received (left by the previous stranger). */
  gifts: Gift[];
  /** Gifts this runner left for the next stranger. */
  left: Gift[];
  chain: number;
  score: number;
  /** Final progress in pixels. */
  s: number;
  pickups: number;
  /** How many later strangers picked up a gift this runner left. */
  helped: number;
}

export interface BoardEntry {
  name: string;
  score: number;
  chain: number;
}

export interface Saved {
  version: 1;
  nextId: number;
  queue: RunRecord[];
  board: BoardEntry[];
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

// Bump when the physics change: stored input logs only replay correctly under the rules they were made with.
const KEY = 'ghostqueue.v2';
export const QUEUE_KEEP = 12;
export const BOARD_KEEP = 10;

export function memoryKV(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

export function browserKV(): KV {
  try {
    const t = '__gq_probe';
    localStorage.setItem(t, '1');
    localStorage.removeItem(t);
    return localStorage;
  } catch {
    return memoryKV();
  }
}

function valid(d: unknown): d is Saved {
  const s = d as Saved;
  return !!s && s.version === 1 && Array.isArray(s.queue) && Array.isArray(s.board) && typeof s.nextId === 'number';
}

export function load(kv: KV): Saved | null {
  try {
    const raw = kv.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return valid(d) && d.queue.length > 0 ? d : null;
  } catch {
    return null;
  }
}

export function save(kv: KV, d: Saved): void {
  try {
    kv.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage full or blocked: keep playing from memory */
  }
}

export function clear(kv: KV): void {
  kv.removeItem(KEY);
}

export function addRecord(d: Saved, rec: RunRecord, completedChain = rec.chain): Saved {
  const board = [...d.board, { name: rec.name, score: rec.score, chain: completedChain }]
    .sort((a, b) => b.score - a.score)
    .slice(0, BOARD_KEEP);
  return { ...d, nextId: Math.max(d.nextId, rec.id + 1), queue: [...d.queue, rec].slice(-QUEUE_KEEP), board };
}
