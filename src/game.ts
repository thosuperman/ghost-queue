// Booth state machine: title -> countdown -> play -> result (leave help) -> sent -> title.
import { isMuted, sfx, toggleMute, unlockAudio } from './audio';
import {
  GIFT_INFO, GIFT_TYPES, Gift, GiftType, MAX_GIFTS_LEFT, MAX_LAT, callsign, multiplier, nextChain, baseScore, placeGift, validatePlacement,
} from './gifts';
import { buildTrackLayer, chainPips, drawCar, drawGiftMarker, drawHazard, giftIcon, pill, txt, Ctx } from './render';
import { decodeInputs } from './replay';
import { pursuit } from './bots';
import { Outcome, commitRun, defaultGifts, evaluate, freshSaved, previous } from './session';
import { DT, Frame, HAZARDS, RUN_TICKS, SimState, hazardPos, initState, makeCourse, simulate, step, Course } from './sim';
import { Saved, browserKV, clear, load, save } from './store';
import { H, HALF_W, L, W, nearestRoad, roadPos } from './track';

type Phase = 'title' | 'countdown' | 'play' | 'result' | 'sent';
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string }
interface Banner { title: string; sub: string; color: string; age: number; ttl: number }

const COUNTDOWN_S = 2.4;
const RESULT_IDLE_S = 25;
const SENT_IDLE_S = 12;

export class Game {
  private readonly g: Ctx;
  private readonly layer: HTMLCanvasElement;
  private kv = browserKV();
  private data: Saved;
  private phase: Phase = 'title';
  private phaseT = 0;
  private clock = 0;
  private idleT = 0;
  private acc = 0;
  private last = 0;
  private keys = new Set<string>();
  private pointerSide = 0;
  private mouse = { x: W / 2, y: H / 2 };

  private ghost: Frame[] = [];
  private course: Course = makeCourse([]);
  private st: SimState = initState(this.course);
  private inputs: number[] = [];
  private particles: Particle[] = [];
  private banner: Banner | null = null;
  private flash = { color: '#fff', t: 0 };
  private shake = 0;
  private flashPip = -1;

  private outcome: Outcome | null = null;
  private placed: Gift[] = [];
  private pick: { type: GiftType; u: number; lat: number } = { type: 'shield', u: 0.3, lat: 0 };
  private sentInfo = { next: '', helped: 0 };

  constructor(private canvas: HTMLCanvasElement) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    this.g = canvas.getContext('2d')!;
    this.g.scale(dpr, dpr);
    this.layer = buildTrackLayer(dpr);
    this.data = load(this.kv) ?? freshSaved();
    save(this.kv, this.data);
    this.loadGhost();
    this.bind();
  }

  start(): void {
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ---------- setup ----------
  private prev() {
    return previous(this.data);
  }
  private loadGhost(): void {
    const p = this.prev();
    this.ghost = simulate(p.gifts, decodeInputs(p.inputs)).frames;
    this.course = makeCourse(p.left);
  }
  private toTitle(): void {
    this.phase = 'title';
    this.phaseT = 0;
    this.banner = null;
    this.particles = [];
    this.keys.clear();
    this.loadGhost();
  }
  private beginRun(): void {
    unlockAudio();
    this.loadGhost();
    this.st = initState(this.course);
    this.inputs = [];
    this.acc = 0;
    this.particles = [];
    this.banner = null;
    this.flashPip = -1;
    this.outcome = null;
    this.phase = 'countdown';
    this.phaseT = 0;
    this.lastBeep = -1;
  }
  private lastBeep = -1;

  // ---------- input ----------
  private bind(): void {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      this.idleT = 0;
      this.keys.add(e.key.toLowerCase());
      this.onKey(e.key, e.repeat);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.pointerSide = 0; });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.idleT = 0;
      unlockAudio();
      this.mouseFrom(e);
      this.onPointer();
    });
    window.addEventListener('pointerup', () => { this.pointerSide = 0; });
    this.canvas.addEventListener('pointermove', (e) => this.mouseFrom(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private mouseFrom(e: PointerEvent): void {
    const r = this.canvas.getBoundingClientRect();
    this.mouse = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    if (e.buttons && this.phase === 'play') this.pointerSide = this.mouse.x < W / 2 ? -1 : 1;
  }
  private onKey(key: string, repeat: boolean): void {
    const k = key.toLowerCase();
    unlockAudio();
    if (k === 'm') { toggleMute(); return; }
    if (k === 'r' && this.phase === 'title' && !repeat && this.keys.has('shift')) { this.resetQueue(); return; }
    if (k === 'r' || k === 'escape') { if (!repeat) this.resetForNextPlayer(); return; }
    const go = k === ' ' || k === 'enter';
    if (this.phase === 'title' && go && !repeat) this.beginRun();
    else if (this.phase === 'sent' && go && !repeat) this.toTitle();
    else if (this.phase === 'result') this.resultKey(k, go, repeat);
  }
  private onPointer(): void {
    if (this.phase === 'title') this.beginRun();
    else if (this.phase === 'sent') this.toTitle();
    else if (this.phase === 'play') this.pointerSide = this.mouse.x < W / 2 ? -1 : 1;
    else if (this.phase === 'result') {
      const chip = this.chipAt(this.mouse.x, this.mouse.y);
      if (chip) { this.pick.type = chip; return; }
      const n = nearestRoad(this.mouse.x, this.mouse.y);
      this.pick.u = n.u;
      this.pick.lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, n.lat));
      this.tryPlace();
    }
  }
  private resultKey(k: string, go: boolean, repeat: boolean): void {
    const idx = GIFT_TYPES.indexOf(this.pick.type);
    if (k === 'arrowleft' || k === 'a') this.pick.u = (this.pick.u - 0.008 + 1) % 1;
    else if (k === 'arrowright' || k === 'd') this.pick.u = (this.pick.u + 0.008) % 1;
    else if (k === 'arrowup' || k === 'w') this.pick.type = GIFT_TYPES[(idx + 3) % 4];
    else if (k === 'arrowdown' || k === 's' || k === 'tab') this.pick.type = GIFT_TYPES[(idx + 1) % 4];
    else if (['1', '2', '3', '4'].includes(k)) this.pick.type = GIFT_TYPES[Number(k) - 1];
    else if (go && !repeat) this.tryPlace();
  }
  /** Operator reset (Shift+R on the title): forget all local runs and start from the seeded strangers. */
  private resetQueue(): void {
    clear(this.kv);
    this.data = freshSaved();
    save(this.kv, this.data);
    this.toTitle();
  }
  /** One button between players: always lands on the title in well under a second. */
  private resetForNextPlayer(): void {
    if (this.phase === 'result') this.finishPlacement(true);
    if (this.phase !== 'title') this.toTitle();
  }

  // ---------- turn flow ----------
  private tryPlace(): void {
    const who = callsign(this.data.nextId);
    const gift: Gift = { type: this.pick.type, u: this.pick.u, lat: this.pick.lat, from: who };
    if (!validatePlacement(this.placed, gift).ok) { sfx.hit(); return; }
    this.placed = placeGift(this.placed, gift);
    sfx.place();
    this.burst(roadPos(gift.u, gift.lat).x, roadPos(gift.u, gift.lat).y, GIFT_INFO[gift.type].color, 18);
    if (this.placed.length >= MAX_GIFTS_LEFT) this.finishPlacement(false);
  }
  private finishPlacement(auto: boolean): void {
    if (this.phase !== 'result') return;
    const who = callsign(this.data.nextId);
    const left = auto ? defaultGifts(who, this.placed) : this.placed;
    const { saved } = commitRun(this.data, this.prev(), this.inputs, left);
    this.data = saved;
    save(this.kv, this.data);
    this.sentInfo = { next: callsign(this.data.nextId), helped: 0 };
    this.phase = 'sent';
    this.phaseT = 0;
    this.idleT = 0;
  }
  private finishPlay(): void {
    this.outcome = evaluate(this.prev(), this.inputs);
    this.placed = [];
    this.pick = { type: 'shield', u: 0.3, lat: 0 };
    this.phase = 'result';
    this.phaseT = 0;
    this.idleT = 0;
    this.banner = null;
    sfx.end();
  }

  // ---------- update ----------
  /** QA hook: add ?autoplay to the URL and the page plays whole turns by itself. */
  private autoplay = new URLSearchParams(location.search).has('autoplay');
  private autoSteer(): number {
    let aim = 0;
    for (let i = 0; i < this.course.gifts.length; i++) {
      if (this.st.picked[i]) continue;
      const p = this.course.giftPos[i];
      if (Math.hypot(p.x - this.st.x, p.y - this.st.y) < 260) aim = this.course.gifts[i].lat;
    }
    for (let i = 0; i < HAZARDS.length; i++) {
      if (this.st.hazOff[i]) continue;
      const ahead = ((((HAZARDS[i].u * L - (((this.st.s % L) + L) % L)) % L) + L) % L);
      if (ahead < 190) aim = -Math.sign(HAZARDS[i].lat) * 30;
    }
    return pursuit(this.st, 100, aim) / 127;
  }
  private steerNow(): number {
    if (this.autoplay) return this.autoSteer();
    const l = this.keys.has('arrowleft') || this.keys.has('a') ? 1 : 0;
    const r = this.keys.has('arrowright') || this.keys.has('d') ? 1 : 0;
    const k = r - l;
    return k !== 0 ? k : this.pointerSide;
  }
  private fast = new URLSearchParams(location.search).has('fast');
  private update(dtRaw: number): void {
    const dt = this.fast ? dtRaw * 6 : dtRaw;
    this.clock += dt;
    this.phaseT += dt;
    if (this.autoplay && this.phase === 'title' && this.phaseT > 1) this.beginRun();
    if (this.autoplay && this.phase === 'sent' && this.phaseT > 1.5) this.toTitle();
    if (this.banner) { this.banner.age += dt; if (this.banner.age > this.banner.ttl) this.banner = null; }
    if (this.flash.t > 0) this.flash.t -= dt;
    if (this.shake > 0) this.shake -= dt;
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; }

    if (this.phase === 'countdown') {
      const n = Math.ceil(COUNTDOWN_S - this.phaseT);
      if (n !== this.lastBeep && n >= 1) { this.lastBeep = n; sfx.tick(); }
      if (this.phaseT >= COUNTDOWN_S) { this.phase = 'play'; this.phaseT = 0; sfx.go(); }
    } else if (this.phase === 'play') {
      this.acc += dt;
      while (this.acc >= DT && this.st.tick < RUN_TICKS) {
        this.acc -= DT;
        const s = Math.round(this.steerNow() * 127) | 0;
        this.inputs.push(s);
        for (const ev of step(this.st, this.course, s)) this.onEvent(ev);
      }
      if (this.st.tick >= RUN_TICKS) this.finishPlay();
    } else if (this.phase === 'result') {
      this.idleT += dt;
      if (this.autoplay && this.phaseT > 1.5) { this.pick = { type: GIFT_TYPES[this.placed.length * 2], u: 0.25 + 0.3 * this.placed.length, lat: 0 }; this.tryPlace(); this.phaseT = 0; }
      if (this.keys.size === 0 && this.idleT > RESULT_IDLE_S) this.finishPlacement(true);
      else if (this.mouseOnRoad()) {
        const n = nearestRoad(this.mouse.x, this.mouse.y);
        this.pick.u = n.u;
        this.pick.lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, n.lat));
      }
    } else if (this.phase === 'sent') {
      this.idleT += dt;
      if (this.idleT > SENT_IDLE_S) this.toTitle();
    }
  }
  private mouseOnRoad(): boolean {
    const n = nearestRoad(this.mouse.x, this.mouse.y);
    const p = roadPos(n.u, n.lat);
    return Math.hypot(p.x - this.mouse.x, p.y - this.mouse.y) < 30 && Math.abs(n.lat) < HALF_W + 14;
  }
  private burst(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 180;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7, max: 0.7, color });
    }
  }
  private onEvent(ev: ReturnType<typeof step>[number]): void {
    if (ev.kind === 'gift') {
      const gift = this.course.gifts[ev.index];
      const info = GIFT_INFO[gift.type];
      const p = this.course.giftPos[ev.index];
      this.burst(p.x, p.y, info.color, 36);
      this.banner = {
        title: `${gift.from.toUpperCase()} LEFT YOU ${gift.type === 'charge' ? 'A CHARGE PAD' : gift.type === 'shortcut' ? 'A SKIP GATE' : gift.type === 'decoy' ? 'A DECOY' : 'A SHIELD'}`,
        sub: `${info.effect}${this.st.pickups === 1 ? ' · chain +1' : ''}`, color: info.color, age: 0, ttl: 2.8,
      };
      this.flash = { color: info.color, t: 0.45 };
      if (this.st.pickups === 1) this.flashPip = Math.min(8, this.prev().chain);
      sfx.gift();
      if (gift.type === 'charge') sfx.boost();
    } else if (ev.kind === 'wall' || ev.kind === 'hazard') { sfx.hit(); this.shake = 0.25; }
    else if (ev.kind === 'block') { sfx.block(); this.flash = { color: '#4ee0ff', t: 0.3 }; }
    else if (ev.kind === 'warp') { sfx.warp(); this.flash = { color: '#ffd24a', t: 0.3 }; }
    else if (ev.kind === 'decoy') for (const i of ev.removed) this.burst(hazardPos[i].x, hazardPos[i].y, '#ff6bd6', 22);
  }

  // ---------- drawing ----------
  private chipAt(x: number, y: number): GiftType | null {
    for (let i = 0; i < 4; i++) {
      const cx = 640 - 4 * 62 + 31 + i * 124;
      if (Math.abs(x - cx) < 56 && Math.abs(y - 452) < 24) return GIFT_TYPES[i];
    }
    return null;
  }
  private draw(): void {
    const g = this.g;
    g.save();
    g.clearRect(0, 0, W, H);
    g.drawImage(this.layer, 0, 0, W, H);
    if (this.shake > 0) g.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    const t = this.clock;
    const playing = this.phase === 'play' || this.phase === 'countdown';
    const showWorld = this.phase !== 'sent';

    if (showWorld && this.phase !== 'result') {
      HAZARDS.forEach((_, i) => { if (!(playing && this.st.hazOff[i])) drawHazard(g, hazardPos[i].x, hazardPos[i].y); });
    } else if (this.phase === 'result') {
      HAZARDS.forEach((_, i) => drawHazard(g, hazardPos[i].x, hazardPos[i].y));
    }
    if (this.phase === 'title' || playing) {
      this.course.gifts.forEach((gf, i) => {
        if (playing && this.st.picked[i]) return;
        const p = this.course.giftPos[i];
        drawGiftMarker(g, gf.type, p.x, p.y, t, gf.from);
      });
    }
    if (this.phase === 'result') {
      this.placed.forEach((gf) => { const p = roadPos(gf.u, gf.lat); drawGiftMarker(g, gf.type, p.x, p.y, t, 'YOU', false); });
      this.drawPickCursor(g, t);
    }
    // ghost
    const gi = this.phase === 'play' ? this.st.tick : Math.floor((this.clock * 60) % RUN_TICKS);
    if (this.phase === 'title' || playing) {
      const f = this.ghost[Math.min(gi, this.ghost.length - 1)];
      drawCar(g, f.x, f.y, f.h, '#9fb4ff', 0.5, false, false, t);
      txt(g, this.prev().name, f.x, f.y - 26, 12, '#cfd9ff');
    }
    if (playing) drawCar(g, this.st.x, this.st.y, this.st.h, '#ff8a3d', 1, this.st.shield, this.st.boost > 0, t);
    for (const p of this.particles) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    g.globalAlpha = 1;
    g.restore();

    if (this.flash.t > 0) {
      g.strokeStyle = this.flash.color;
      g.globalAlpha = Math.min(1, this.flash.t * 2.2);
      g.lineWidth = 16;
      g.strokeRect(8, 8, W - 16, H - 16);
      g.globalAlpha = 1;
    }
    if (this.phase === 'title') this.drawTitle(g, t);
    else if (playing) this.drawHud(g, t);
    else if (this.phase === 'result') this.drawResult(g, t);
    else this.drawSent(g);
    if (isMuted()) txt(g, 'MUTED (M)', W - 20, H - 18, 12, '#8fa0d6', 'right');
  }

  private drawPickCursor(g: Ctx, t: number): void {
    const gift: Gift = { type: this.pick.type, u: this.pick.u, lat: this.pick.lat, from: 'YOU' };
    const ok = validatePlacement(this.placed, gift).ok;
    const p = roadPos(this.pick.u, this.pick.lat);
    g.save();
    g.globalAlpha = 0.9;
    g.strokeStyle = ok ? '#7dff7a' : '#ff5a4a';
    g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.arc(p.x, p.y, 30 + 3 * Math.sin(t * 6), 0, Math.PI * 2);
    g.stroke();
    g.restore();
    giftIcon(g, this.pick.type, p.x, p.y, 17, GIFT_INFO[this.pick.type].color);
  }

  private chainRow(g: Ctx, x: number, y: number, t: number, live: boolean): void {
    const prevChain = this.prev().chain;
    const picked = live ? this.st.pickups > 0 : (this.outcome?.pickups ?? 0) > 0;
    const filled = picked ? Math.min(9, prevChain + 1) : 0;
    chainPips(g, x, y, filled, picked ? 0 : prevChain, picked ? this.flashPip : -1, t);
  }

  private drawHud(g: Ctx, t: number): void {
    const p = this.prev();
    const secs = Math.max(0, Math.ceil((RUN_TICKS - this.st.tick) / 60));
    pill(g, 16, 12, W - 32, 62, '#0b1226d0');
    txt(g, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 70, 43, 34, secs <= 10 ? '#ff8a6b' : '#fff');
    const picked = this.st.pickups > 0;
    const chain = nextChain(p.chain, picked ? 1 : 0);
    const mult = multiplier(chain);
    txt(g, String(Math.round(baseScore(this.st.s) * mult)).replace(/\B(?=(\d{3})+$)/g, ','), 300, 38, 30, '#fff');
    txt(g, `x${mult.toFixed(2)}`, 300, 62, 13, picked ? '#ffd24a' : '#8fa0d6');
    txt(g, 'CHAIN', 458, 26, 11, '#8fa0d6', 'left');
    this.chainRow(g, 458, 40, t, true);
    if (!picked && p.chain > 0) txt(g, 'grab a gift to keep it', 658, 49, 12, '#4ee0ff', 'left');
    const gf = this.ghost[Math.min(this.st.tick, this.ghost.length - 1)];
    const gap = Math.round((this.st.s - gf.s) / 10);
    txt(g, `vs ${p.name}`, W - 40, 26, 12, '#8fa0d6', 'right');
    txt(g, `${gap >= 0 ? '+' : ''}${gap} m`, W - 40, 50, 22, gap >= 0 ? '#7dff7a' : '#ff8a6b', 'right');

    if (this.banner) {
      const a = Math.min(1, (this.banner.ttl - this.banner.age) * 3, this.banner.age * 6 + 0.2);
      g.globalAlpha = Math.max(0, a);
      pill(g, W / 2 - 340, 232, 680, 74, '#0b1226f0', this.banner.color);
      txt(g, this.banner.title, W / 2, 256, 26, this.banner.color);
      txt(g, this.banner.sub, W / 2, 288, 16, '#e6ecff');
      g.globalAlpha = 1;
    }
    if (this.phase === 'countdown') {
      const n = Math.max(1, Math.ceil(COUNTDOWN_S - this.phaseT));
      pill(g, W / 2 - 250, 250, 500, 220, '#0b1226e6');
      txt(g, String(n), W / 2, 330, 100, '#fff');
      const k = p.left.length;
      txt(g, `${p.name} left you ${k} gift${k === 1 ? '' : 's'}`, W / 2, 415, 24, '#ffd24a');
      txt(g, 'drive through the glowing markers', W / 2, 446, 15, '#cfd9ff');
    } else if (this.st.tick < 60 * 6 && !this.banner) {
      txt(g, `Glowing markers = gifts left by ${p.name}`, W / 2, H - 24, 16, '#ffd24a');
    }
    txt(g, '← → steer · or hold left/right side · R: new player', 20, H - 18, 12, '#6f7fb0', 'left');
  }

  private drawTitle(g: Ctx, t: number): void {
    const p = this.prev();
    pill(g, W / 2 - 300, 228, 600, 270, '#0b1226e6', '#5a6bb0');
    txt(g, 'GHOST QUEUE', W / 2, 272, 46, '#fff');
    txt(g, `${p.name} left you ${p.left.length} gifts.`, W / 2, 322, 26, '#ffd24a');
    txt(g, `Race their ghost. Use their help. Leave yours for ${callsign(this.data.nextId)}.`, W / 2, 354, 15, '#cfd9ff');
    chainPips(g, W / 2 - 100, 378, p.chain, 0, -1, t);
    txt(g, `chain ${p.chain} / 9`, W / 2, 414, 13, '#8fa0d6');
    g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 4);
    pill(g, W / 2 - 170, 436, 340, 44, '#ff8a3d');
    txt(g, 'PRESS SPACE OR CLICK TO RACE', W / 2, 458, 18, '#1a0f05');
    g.globalAlpha = 1;
    if (p.helped > 0) txt(g, `${p.name}'s gifts have helped ${p.helped} stranger${p.helped === 1 ? '' : 's'}`, W / 2, 514, 13, '#8fa0d6');
  }

  private drawResult(g: Ctx, t: number): void {
    const o = this.outcome!;
    const p = this.prev();
    pill(g, W / 2 - 300, 214, 600, 292, '#0b1226ea', '#5a6bb0');
    txt(g, String(o.score).replace(/\B(?=(\d{3})+$)/g, ','), W / 2, 262, 56, '#fff');
    const parts = [`${o.base} dist`, o.beatGhost ? `+${o.ghostBonus} beat ${p.name}` : `${p.name} was faster`, `x${o.mult.toFixed(2)} chain`];
    txt(g, parts.join('  ·  '), W / 2, 306, 14, '#cfd9ff');
    chainPips(g, W / 2 - 100, 326, o.chain, 0, o.chain > 0 ? o.chain - 1 : -1, t);
    txt(g, o.pickups > 0
      ? `${p.name}'s help carried you: chain ${o.prevChain} → ${o.chain}`
      : `You skipped ${p.name}'s help: chain broken`, W / 2, 364, 15, o.pickups > 0 ? '#ffd24a' : '#ff8a6b');
    const left = MAX_GIFTS_LEFT - this.placed.length;
    txt(g, `Leave help for ${callsign(this.data.nextId)}: ${left} gift${left === 1 ? '' : 's'} to place`, W / 2, 396, 20, '#fff');
    txt(g, 'click the road · or ← → move, ↑ ↓ type, SPACE place', W / 2, 420, 13, '#8fa0d6');
    GIFT_TYPES.forEach((ty, i) => {
      const cx = 640 - 4 * 62 + 31 + i * 124;
      const sel = this.pick.type === ty;
      pill(g, cx - 56, 436, 112, 32, sel ? '#1f2c55' : '#121a33', sel ? GIFT_INFO[ty].color : '#2c3a66');
      giftIcon(g, ty, cx - 36, 452, 11, GIFT_INFO[ty].color);
      txt(g, GIFT_INFO[ty].label, cx + 10, 452, 11, '#e6ecff');
    });
    txt(g, `${GIFT_TYPES.indexOf(this.pick.type) + 1}: ${GIFT_INFO[this.pick.type].effect}`, W / 2, 488, 13, GIFT_INFO[this.pick.type].color);
  }

  private drawSent(g: Ctx): void {
    pill(g, W / 2 - 300, 130, 600, 460, '#0b1226f0', '#5a6bb0');
    txt(g, 'SENT!', W / 2, 180, 44, '#7dff7a');
    txt(g, `${this.sentInfo.next} will find your gifts.`, W / 2, 224, 22, '#ffd24a');
    txt(g, `Chain is at ${previous(this.data).chain} / 9 · pass it on`, W / 2, 254, 15, '#cfd9ff');
    txt(g, 'TOP RUNS ON THIS MACHINE', W / 2, 300, 13, '#8fa0d6');
    this.data.board.slice(0, 6).forEach((b, i) => {
      const y = 332 + i * 30;
      const me = b.name === previous(this.data).name;
      txt(g, `${i + 1}.`, W / 2 - 220, y, 17, '#8fa0d6', 'left');
      txt(g, b.name, W / 2 - 190, y, 17, me ? '#ffd24a' : '#fff', 'left');
      txt(g, `chain ${b.chain}`, W / 2 + 60, y, 13, '#8fa0d6', 'left');
      txt(g, String(b.score), W / 2 + 220, y, 17, me ? '#ffd24a' : '#fff', 'right');
    });
    pill(g, W / 2 - 170, 534, 340, 40, '#ff8a3d');
    txt(g, 'NEXT PLAYER: SPACE OR CLICK', W / 2, 554, 17, '#1a0f05');
  }
}
