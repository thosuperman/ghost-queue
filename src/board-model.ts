// What the crowd screen shows, derived from the saved queue. No DOM here, so it can be tested.
import { CHAIN_MAX, GiftType } from './gifts';
import type { RunRecord, Saved } from './store';

export interface Handoff {
  from: string;
  gift: GiftType;
  /** Who played next, or null while the gift is still waiting on the road. */
  to: string | null;
  helped: boolean;
}

/** Newest first. Each player leaves one gift, and only the next player can use it. */
export function handoffs(queue: readonly RunRecord[], max = 6): Handoff[] {
  return queue
    .map((giver, i) => {
      const next = queue[i + 1];
      return { from: giver.name, gift: giver.left[0]?.type ?? 'shield', to: next?.name ?? null, helped: (next?.pickups ?? 0) > 0 };
    })
    .reverse()
    .slice(0, max);
}

export interface ChainView {
  names: string[];
  complete: boolean;
}

/** Names on the current chain, oldest first. A finished chain is stored as 0 even though its last player used a gift. */
export function chainView(d: Saved): ChainView {
  const last = d.queue[d.queue.length - 1];
  if (!last) return { names: [], complete: false };
  const complete = last.chain === 0 && last.pickups > 0;
  const links = complete ? CHAIN_MAX : last.chain;
  return { names: links > 0 ? d.queue.slice(-links).map((r) => r.name) : [], complete };
}
