// Drawing helpers: track layer, gift icons, cars. Everything is drawn from shapes.
import { GiftType, GIFT_INFO } from './gifts';
import { H, HALF_W, N, W, pts, pointAt, L } from './track';
import { HAZARD_R } from './sim';

export type Ctx = CanvasRenderingContext2D;

export function buildTrackLayer(dpr: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W * dpr;
  c.height = H * dpr;
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  const bg = g.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 760);
  bg.addColorStop(0, '#141c38');
  bg.addColorStop(1, '#070b18');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const path = () => {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < N; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
  };
  g.lineJoin = 'round';
  g.strokeStyle = '#5a6bb0';
  g.lineWidth = HALF_W * 2 + 10;
  path();
  g.stroke();
  g.strokeStyle = '#1b2442';
  g.lineWidth = HALF_W * 2;
  path();
  g.stroke();
  g.strokeStyle = '#2c3a66';
  g.lineWidth = 3;
  g.setLineDash([16, 18]);
  path();
  g.stroke();
  g.setLineDash([]);
  // start / finish line
  const p = pointAt(0);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(Math.atan2(p.ty, p.tx));
  for (let r = 0; r < 8; r++) {
    for (let k = 0; k < 2; k++) {
      g.fillStyle = (r + k) % 2 ? '#f4f6ff' : '#10152b';
      g.fillRect(-8 + k * 8, -HALF_W + r * (HALF_W / 4), 8, HALF_W / 4);
    }
  }
  g.restore();
  void L;
  return c;
}

export function txt(g: Ctx, s: string, x: number, y: number, size: number, color = '#fff', align: CanvasTextAlign = 'center', weight = '700'): void {
  g.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(s, x, y);
}

export function pill(g: Ctx, x: number, y: number, w: number, h: number, fill: string, stroke?: string): void {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(18, h / 2));
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = 2;
    g.stroke();
  }
}

export function giftIcon(g: Ctx, type: GiftType, x: number, y: number, r: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#0b1226';
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = color;
  g.stroke();
  g.fillStyle = color;
  g.strokeStyle = color;
  const s = r / 20;
  g.scale(s, s);
  g.beginPath();
  if (type === 'shield') {
    g.moveTo(0, -12); g.lineTo(10, -8); g.lineTo(9, 3); g.lineTo(0, 13); g.lineTo(-9, 3); g.lineTo(-10, -8);
    g.closePath(); g.fill();
  } else if (type === 'shortcut') {
    g.lineWidth = 4; g.lineJoin = 'round';
    g.moveTo(-10, -9); g.lineTo(-1, 0); g.lineTo(-10, 9);
    g.moveTo(1, -9); g.lineTo(10, 0); g.lineTo(1, 9);
    g.stroke();
  } else if (type === 'decoy') {
    g.globalAlpha = 0.55; g.arc(-5, 0, 8, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.beginPath(); g.arc(5, 0, 8, 0, Math.PI * 2); g.fill();
  } else {
    g.moveTo(3, -13); g.lineTo(-8, 3); g.lineTo(-1, 3); g.lineTo(-4, 13); g.lineTo(8, -4); g.lineTo(1, -4);
    g.closePath(); g.fill();
  }
  g.restore();
}

/** A gift left by another stranger: pulsing glow, light beam and a name tag. */
export function drawGiftMarker(g: Ctx, type: GiftType, x: number, y: number, t: number, from: string, tag = true): void {
  const info = GIFT_INFO[type];
  const pulse = 1 + 0.12 * Math.sin(t * 4);
  const glow = g.createRadialGradient(x, y, 4, x, y, 46 * pulse);
  glow.addColorStop(0, info.color + 'aa');
  glow.addColorStop(1, info.color + '00');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(x, y, 46 * pulse, 0, Math.PI * 2);
  g.fill();
  const beam = g.createLinearGradient(x, y - 14, x, y - 64);
  beam.addColorStop(0, info.color + 'cc');
  beam.addColorStop(1, info.color + '00');
  g.fillStyle = beam;
  g.fillRect(x - 3, y - 64, 6, 50);
  giftIcon(g, type, x, y - 2 * Math.sin(t * 4), 17, info.color);
  if (tag) {
    const label = `${from.toUpperCase()} · ${info.label}`;
    g.font = '700 12px system-ui, sans-serif';
    const w = g.measureText(label).width + 16;
    const ly = y < 150 ? y + 30 : y - 92;
    pill(g, x - w / 2, ly, w, 22, '#0b1226dd', info.color);
    txt(g, label, x, ly + 11, 12, '#fff');
  }
}

export function drawHazard(g: Ctx, x: number, y: number): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#ff5a4a';
  g.strokeStyle = '#ffb3a8';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 ? HAZARD_R * 0.6 : HAZARD_R * 1.15;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

export function drawCar(g: Ctx, x: number, y: number, h: number, body: string, alpha = 1, shield = false, boost = false, t = 0): void {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(h);
  if (boost) {
    g.fillStyle = '#7dff7a';
    g.beginPath();
    g.moveTo(-14, 0); g.lineTo(-34 - 6 * Math.sin(t * 40), -5); g.lineTo(-34 - 6 * Math.sin(t * 40), 5);
    g.closePath(); g.fill();
  }
  g.fillStyle = body;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(16, 0); g.lineTo(-11, -10); g.lineTo(-6, 0); g.lineTo(-11, 10);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  if (shield) {
    g.save();
    g.strokeStyle = '#4ee0ff';
    g.lineWidth = 3;
    g.globalAlpha = 0.6 + 0.3 * Math.sin(t * 10);
    g.beginPath();
    g.arc(x, y, 22, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
}

export function chainPips(g: Ctx, x: number, y: number, filled: number, atRisk: number, flashIdx: number, t: number): void {
  for (let i = 0; i < 9; i++) {
    const px = x + i * 22;
    g.beginPath();
    g.roundRect(px, y, 17, 17, 5);
    if (i < filled) {
      g.fillStyle = i === flashIdx ? '#fff' : '#ffd24a';
      g.fill();
    } else if (i < atRisk) {
      g.strokeStyle = '#4ee0ff';
      g.globalAlpha = 0.5 + 0.4 * Math.sin(t * 6);
      g.lineWidth = 2;
      g.stroke();
      g.globalAlpha = 1;
    } else {
      g.fillStyle = '#1d2748';
      g.fill();
    }
  }
}
