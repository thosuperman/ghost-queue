// Live messages from the game window to the crowd screen (board.html) in the same browser. No network involved.
import type { GiftType } from './gifts';

export type LiveMessage =
  | { kind: 'idle' }
  | { kind: 'playing' }
  | { kind: 'helped'; from: string; gift: GiftType }
  | { kind: 'choosing'; chain: number; score: number };

const CHANNEL = 'ghostqueue.live';

function open(): BroadcastChannel | null {
  return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
}

let out: BroadcastChannel | null | undefined;
export function publish(message: LiveMessage): void {
  out ??= open();
  out?.postMessage(message);
}

export function subscribe(onMessage: (message: LiveMessage) => void): void {
  open()?.addEventListener('message', (e: MessageEvent<LiveMessage>) => onMessage(e.data));
}
