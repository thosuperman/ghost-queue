// Crowd screen: open board.html in a second window of the same browser. It reads the saved queue and listens
// to the game window, so people waiting (and the player who just left) can see gifts being used.
import { chainView, handoffs } from './board-model';
import { CHAIN_MAX, GIFT_INFO, GiftType } from './gifts';
import { LiveMessage, subscribe } from './live';
import { freshSaved } from './session';
import { browserKV, load, Saved } from './store';

const kv = browserKV();
const $ = (id: string): HTMLElement => document.getElementById(id)!;
let live: LiveMessage = { kind: 'idle' };

const ICON: Record<GiftType, string> = {
  shield: 'M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z',
  shortcut: 'M4 5l7 7-7 7V5zm9 0l7 7-7 7V5z',
  decoy: 'M9 6a6 6 0 100 12A6 6 0 009 6zm7 1.5a4.8 4.8 0 010 9 8 8 0 000-9z',
  charge: 'M13 2L5 14h6l-1 8 9-13h-6z',
};

function el(tag: string, cls = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function icon(type: GiftType): HTMLElement {
  const box = el('span', 'icon');
  box.style.color = GIFT_INFO[type].color;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICON[type]);
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  box.append(svg);
  return box;
}

const giftName = (type: GiftType): string => GIFT_INFO[type].label.toLowerCase();

function drawNow(d: Saved): void {
  const last = d.queue[d.queue.length - 1];
  const gift = last.left[0].type;
  const now = $('now');
  now.className = live.kind;
  const line = $('now-line');
  const sub = $('now-sub');
  if (live.kind === 'helped') {
    line.textContent = `${live.from}'s ${giftName(live.gift)} just helped a stranger!`;
    sub.textContent = 'The chain grows by one.';
  } else if (live.kind === 'playing') {
    line.textContent = `Will this player find ${last.name}'s ${giftName(gift)}?`;
    sub.textContent = 'Playing now. Miss the gift and the chain breaks.';
  } else if (live.kind === 'choosing') {
    line.textContent = live.chain > 0 ? `Link ${live.chain} of ${CHAIN_MAX}! ${live.score.toLocaleString('en-US')} points` : `${live.score.toLocaleString('en-US')} points, but the chain broke`;
    sub.textContent = 'Now choosing a gift for the next player. That could be you.';
  } else {
    line.textContent = `${last.name} left a ${giftName(gift)} for the next player`;
    sub.textContent = 'Step up and play. It takes a minute.';
  }
  $('now-icon').replaceChildren(icon(live.kind === 'helped' ? live.gift : gift));
}

function draw(): void {
  const d = load(kv) ?? freshSaved();
  drawNow(d);

  const chain = chainView(d);
  $('chain-title').textContent = chain.complete ? 'Chain of Nine complete!' : `Chain of Nine: ${chain.names.length} so far`;
  $('chain').replaceChildren(...Array.from({ length: CHAIN_MAX }, (_, i) => {
    const li = el('li', chain.names[i] ? 'on' : '');
    li.append(el('b', '', String(i + 1)), el('span', '', chain.names[i] ?? ''));
    return li;
  }));

  $('gifts').replaceChildren(...handoffs(d.queue).map((h) => {
    const li = el('li', h.to === null ? 'waiting' : h.helped ? 'helped' : 'missed');
    const text = h.to === null ? `${h.from}'s ${giftName(h.gift)} is waiting for the next player`
      : h.helped ? `${h.from}'s ${giftName(h.gift)} helped ${h.to}` : `${h.to} missed ${h.from}'s ${giftName(h.gift)}`;
    li.append(icon(h.gift), el('span', '', text));
    return li;
  }));

  $('top').replaceChildren(...d.board.slice(0, 6).map((b) => {
    const li = el('li');
    li.append(el('span', '', b.name), el('b', '', b.score.toLocaleString('en-US')));
    return li;
  }));
}

subscribe((message) => { live = message; draw(); });
window.addEventListener('storage', draw);
draw();
