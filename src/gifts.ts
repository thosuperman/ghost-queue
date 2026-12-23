// Gift rules: types, placement validation, chain and score maths. Pure data, no DOM.

export type GiftType = 'shield' | 'shortcut' | 'decoy' | 'charge';
export const GIFT_TYPES: GiftType[] = ['shield', 'shortcut', 'decoy', 'charge'];

export interface Gift {
  type: GiftType;
  /** Position along the track as a fraction of one lap, in [0, 1). */
  u: number;
  /** Lateral offset from the centre line in pixels, positive to the left of travel. */
  lat: number;
  /** Callsign of the stranger who left it. */
  from: string;
}

export const GIFT_INFO: Record<GiftType, { label: string; effect: string; color: string }> = {
  shield: { label: 'SHIELD', effect: 'Your next crash is free', color: '#56b4e9' },
  shortcut: { label: 'SKIP GATE', effect: 'Jumps you ahead', color: '#e69f00' },
  decoy: { label: 'DECOY', effect: 'Lures the next 2 hazards away', color: '#cc79a7' },
  charge: { label: 'CHARGE PAD', effect: 'Speed boost', color: '#009e73' },
};

export const MAX_GIFTS_LEFT = 1;
export const MAX_LAT = 30;
/** Minimum gap between two gifts, as a lap fraction (about 100 px on the shipped track). */
export const MIN_GAP_U = 0.035;
export const CHAIN_MAX = 9;
export const GHOST_BONUS = 300;

export function wrapU(u: number): number {
  return ((u % 1) + 1) % 1;
}

function gapU(a: number, b: number): number {
  const d = Math.abs(wrapU(a) - wrapU(b));
  return Math.min(d, 1 - d);
}

export type PlacementCheck = { ok: true } | { ok: false; reason: string };

export function validatePlacement(existing: readonly Gift[], g: Gift): PlacementCheck {
  if (!GIFT_TYPES.includes(g.type)) return { ok: false, reason: 'unknown gift type' };
  if (existing.length >= MAX_GIFTS_LEFT) return { ok: false, reason: 'no gifts left to place' };
  if (!Number.isFinite(g.u) || !Number.isFinite(g.lat)) return { ok: false, reason: 'bad position' };
  if (Math.abs(g.lat) > MAX_LAT) return { ok: false, reason: 'off the road' };
  for (const e of existing) {
    if (gapU(e.u, g.u) < MIN_GAP_U) return { ok: false, reason: 'too close to another gift' };
  }
  return { ok: true };
}

/** Returns a new list with the gift added, or the same list if the placement is invalid. */
export function placeGift(existing: readonly Gift[], g: Gift): Gift[] {
  const c = validatePlacement(existing, g);
  if (!c.ok) return [...existing];
  return [...existing, { ...g, u: wrapU(g.u) }];
}

/** Chain continues only if the runner actually used help the previous stranger left. */
export function nextChain(prevChain: number, pickups: number): number {
  if (pickups <= 0) return 0;
  if (prevChain >= CHAIN_MAX) return 1;
  return Math.min(CHAIN_MAX, prevChain + 1);
}

export function multiplier(chain: number): number {
  return 1 + 0.25 * Math.max(0, Math.min(CHAIN_MAX, chain));
}

export function baseScore(progressPx: number): number {
  return Math.floor(Math.max(0, progressPx) / 10);
}

export function scoreRun(progressPx: number, chain: number, beatGhost: boolean, bonusPoints = 0): number {
  return Math.round((baseScore(progressPx) + Math.max(0, bonusPoints) + (beatGhost ? GHOST_BONUS : 0)) * multiplier(chain));
}

const ADJ = ['Maple', 'Quick', 'Quiet', 'Neon', 'Lucky', 'Brave', 'Misty', 'Ember', 'Cosmic', 'Gentle', 'Rapid', 'Sunny'];
const ANI = ['Fox', 'Ibis', 'Otter', 'Heron', 'Lynx', 'Koi', 'Gecko', 'Panda', 'Moth', 'Crane', 'Newt', 'Finch'];

export function callsign(id: number): string {
  return `${ADJ[id % 12]} ${ANI[(id * 5 + Math.floor(id / 12)) % 12]}`;
}
