// Chance / community card faces, drawn on a canvas: used for the 3D card that is drawn from the deck
// and for the flat card in the HUD. Every card looks different: its id picks the background pattern,
// tint and ornament; its effect picks the illustration (signpost, train, coins, wallet, tools, tower,
// key, …) and money effects get a big amount badge.

import { stadtgold } from '@tabletop/shared';

export const CARD_W = 640;
export const CARD_H = 916;

export interface CardLook {
  color: string;
  glyph: string;
  deckName: string;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `#${[f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function wrap(x: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (line && x.measureText(t).width > max) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** the illustration for an effect, centred on (cx, cy), about 220 px tall */
function illustration(x: CanvasRenderingContext2D, e: stadtgold.CardEffect | undefined, color: string, cx: number, cy: number) {
  const dark = shade(color, -0.45);
  const light = shade(color, 0.55);
  x.save();
  x.translate(cx, cy);
  x.lineJoin = 'round';
  x.lineCap = 'round';
  // medallion
  x.fillStyle = light;
  x.beginPath();
  x.arc(0, 0, 130, 0, Math.PI * 2);
  x.fill();
  x.lineWidth = 8;
  x.strokeStyle = color;
  x.stroke();
  x.lineWidth = 2;
  x.beginPath();
  x.arc(0, 0, 116, 0, Math.PI * 2);
  x.stroke();
  x.fillStyle = dark;
  x.strokeStyle = dark;
  x.lineWidth = 10;
  const coin = (px: number, py: number, r: number) => {
    x.fillStyle = '#e6b53d';
    x.beginPath();
    x.ellipse(px, py, r, r * 0.38, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#b8862a';
    x.fillRect(px - r, py, r * 2, r * 0.2);
    x.fillStyle = '#e6b53d';
    x.beginPath();
    x.ellipse(px, py - 2, r, r * 0.38, 0, 0, Math.PI * 2);
    x.fill();
  };
  const arrow = (up: boolean, px: number) => {
    x.fillStyle = up ? '#3f9a4a' : '#c8453a';
    x.save();
    x.translate(px, 0);
    if (!up) x.rotate(Math.PI);
    x.beginPath();
    x.moveTo(0, -70);
    x.lineTo(34, -26);
    x.lineTo(12, -26);
    x.lineTo(12, 50);
    x.lineTo(-12, 50);
    x.lineTo(-12, -26);
    x.lineTo(-34, -26);
    x.closePath();
    x.fill();
    x.restore();
  };
  switch (e?.kind) {
    case 'moveTo': {
      // signpost
      x.fillRect(-7, -70, 14, 150);
      x.fillStyle = color;
      x.beginPath();
      x.moveTo(-70, -70);
      x.lineTo(60, -70);
      x.lineTo(85, -48);
      x.lineTo(60, -26);
      x.lineTo(-70, -26);
      x.fill();
      x.beginPath();
      x.moveTo(70, -6);
      x.lineTo(-60, -6);
      x.lineTo(-85, 16);
      x.lineTo(-60, 38);
      x.lineTo(70, 38);
      x.fill();
      x.fillStyle = dark;
      x.fillRect(-40, 78, 80, 10);
      break;
    }
    case 'moveBy': {
      // footprints and a direction arrow
      const back = e.n < 0;
      for (let i = 0; i < 4; i++) {
        x.save();
        x.translate((i % 2 ? 26 : -26), (back ? -1 : 1) * (60 - i * 42));
        x.beginPath();
        x.ellipse(0, 0, 14, 22, 0, 0, Math.PI * 2);
        x.fill();
        x.beginPath();
        x.arc(0, (back ? 1 : -1) * 30, 9, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }
      x.font = 'bold 54px Georgia, serif';
      x.textAlign = 'center';
      x.fillStyle = color;
      x.fillText(`${back ? '−' : '+'}${Math.abs(e.n)}`, 80, 80);
      break;
    }
    case 'nearest': {
      if (e.target === 'station') {
        // train front
        x.fillStyle = dark;
        x.beginPath();
        x.roundRect(-62, -80, 124, 140, 26);
        x.fill();
        x.fillStyle = light;
        x.fillRect(-46, -62, 92, 48);
        x.fillStyle = '#ffd27e';
        x.beginPath();
        x.arc(-34, 30, 12, 0, Math.PI * 2);
        x.arc(34, 30, 12, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = dark;
        x.fillRect(-80, 74, 160, 10);
        x.fillRect(-50, 60, 14, 20);
        x.fillRect(36, 60, 14, 20);
      } else {
        // light bulb
        x.fillStyle = '#ffd95a';
        x.beginPath();
        x.arc(0, -24, 62, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = dark;
        x.fillRect(-30, 40, 60, 16);
        x.fillRect(-26, 60, 52, 12);
        x.fillRect(-18, 76, 36, 10);
        x.strokeStyle = '#c88a14';
        x.lineWidth = 6;
        x.beginPath();
        x.moveTo(-18, 30);
        x.lineTo(-10, -30);
        x.lineTo(0, -10);
        x.lineTo(10, -30);
        x.lineTo(18, 30);
        x.stroke();
      }
      break;
    }
    case 'collect':
    case 'collectEach': {
      for (let i = 0; i < 5; i++) coin(-30, 70 - i * 18, 44);
      for (let i = 0; i < 3; i++) coin(40, 70 - i * 18, 34);
      arrow(true, 60);
      if (e.kind === 'collectEach') {
        x.fillStyle = dark;
        for (const px of [-80, 80]) {
          x.beginPath();
          x.arc(px, -62, 14, 0, Math.PI * 2);
          x.fill();
          x.fillRect(px - 14, -46, 28, 34);
        }
      }
      break;
    }
    case 'pay':
    case 'payEach': {
      // wallet
      x.fillStyle = shade(color, -0.25);
      x.beginPath();
      x.roundRect(-80, -40, 150, 110, 18);
      x.fill();
      x.fillStyle = dark;
      x.beginPath();
      x.roundRect(20, -2, 60, 36, 10);
      x.fill();
      x.fillStyle = '#e6b53d';
      x.beginPath();
      x.arc(46, 16, 8, 0, Math.PI * 2);
      x.fill();
      coin(-40, -56, 30);
      arrow(false, -70);
      if (e.kind === 'payEach') {
        x.fillStyle = dark;
        for (const px of [60, 100]) {
          x.beginPath();
          x.arc(px, -76, 12, 0, Math.PI * 2);
          x.fill();
          x.fillRect(px - 12, -62, 24, 28);
        }
      }
      break;
    }
    case 'repairs': {
      // crossed hammer and wrench over a little house
      x.fillStyle = color;
      x.beginPath();
      x.moveTo(-60, 10);
      x.lineTo(0, -50);
      x.lineTo(60, 10);
      x.lineTo(60, 80);
      x.lineTo(-60, 80);
      x.closePath();
      x.fill();
      x.fillStyle = light;
      x.fillRect(-14, 36, 28, 44);
      x.save();
      x.rotate(0.7);
      x.fillStyle = dark;
      x.fillRect(-8, -90, 16, 130);
      x.fillRect(-30, -100, 60, 26);
      x.restore();
      x.save();
      x.rotate(-0.7);
      x.fillStyle = shade(color, -0.6);
      x.fillRect(-8, -80, 16, 120);
      x.beginPath();
      x.arc(0, -86, 22, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = light;
      x.fillRect(-7, -110, 14, 26);
      x.restore();
      break;
    }
    case 'goToJail': {
      // the tower with a barred window
      x.fillStyle = dark;
      x.fillRect(-56, -60, 112, 140);
      for (let i = 0; i < 4; i++) x.fillRect(-56 + i * 30, -84, 22, 26);
      x.fillStyle = light;
      x.fillRect(-28, -30, 56, 60);
      x.fillStyle = dark;
      for (let i = 0; i < 4; i++) x.fillRect(-27 + i * 16, -30, 6, 60);
      break;
    }
    case 'jailCard': {
      // big key
      x.lineWidth = 18;
      x.strokeStyle = '#d9a93a';
      x.beginPath();
      x.arc(-40, -20, 36, 0, Math.PI * 2);
      x.stroke();
      x.fillStyle = '#d9a93a';
      x.fillRect(-6, -29, 110, 18);
      x.fillRect(70, -11, 14, 34);
      x.fillRect(92, -11, 12, 26);
      break;
    }
    default:
      break;
  }
  x.restore();
}

function amountOf(e: stadtgold.CardEffect | undefined): { text: string; good: boolean } | null {
  if (!e) return null;
  if (e.kind === 'collect' || e.kind === 'collectEach') return { text: `+${e.amount} T${e.kind === 'collectEach' ? ' je Spieler' : ''}`, good: true };
  if (e.kind === 'pay' || e.kind === 'payEach') return { text: `−${e.amount} T${e.kind === 'payEach' ? ' an jeden' : ''}`, good: false };
  if (e.kind === 'repairs') return { text: `${e.perHouse} T / Haus · ${e.perHotel} T / Hotel`, good: false };
  return null;
}

// ---------- Vienna art deco: black lacquer, gilded edges, stepped corners and fans ----------

const INK = '#121419';
const IVORY = '#f8f1e1';

function gold(x: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#8a6420');
  g.addColorStop(0.25, '#f3d27a');
  g.addColorStop(0.5, '#b8892f');
  g.addColorStop(0.75, '#f7e3a1');
  g.addColorStop(1, '#8a6420');
  return g;
}

/** rectangle with cut (chamfered) corners */
function chamfer(x: CanvasRenderingContext2D, l: number, t: number, r: number, b: number, c: number) {
  x.beginPath();
  x.moveTo(l + c, t);
  x.lineTo(r - c, t);
  x.lineTo(r, t + c);
  x.lineTo(r, b - c);
  x.lineTo(r - c, b);
  x.lineTo(l + c, b);
  x.lineTo(l, b - c);
  x.lineTo(l, t + c);
  x.closePath();
}

/** the lacquer card: black body, a double gilded chamfered frame and stepped corner ornaments */
function decoBody(x: CanvasRenderingContext2D, W: number, H: number, accent: string) {
  x.fillStyle = INK;
  x.beginPath();
  x.roundRect(0, 0, W, H, 30);
  x.fill();
  const gd = gold(x, 0, H);
  x.strokeStyle = gd;
  x.lineWidth = 7;
  chamfer(x, 16, 16, W - 16, H - 16, 34);
  x.stroke();
  x.lineWidth = 2;
  chamfer(x, 30, 30, W - 30, H - 30, 26);
  x.stroke();
  // stepped corners: three nested L-steps and an accent diamond
  for (const [cx, cy, sx, sy] of [
    [30, 30, 1, 1],
    [W - 30, 30, -1, 1],
    [30, H - 30, 1, -1],
    [W - 30, H - 30, -1, -1],
  ] as const) {
    x.save();
    x.translate(cx, cy);
    x.scale(sx, sy);
    x.strokeStyle = gd;
    x.lineWidth = 2.5;
    for (let k = 1; k <= 3; k++) {
      const s = 26 + k * 12;
      x.beginPath();
      x.moveTo(s + 26, k * 9);
      x.lineTo(k * 9, k * 9);
      x.lineTo(k * 9, s + 26);
      x.stroke();
    }
    x.fillStyle = accent;
    x.beginPath();
    x.moveTo(20, 8);
    x.lineTo(32, 20);
    x.lineTo(20, 32);
    x.lineTo(8, 20);
    x.closePath();
    x.fill();
    x.restore();
  }
}

/** a half fan of rays (art-deco sunrise) from (cx, cy) upwards */
function fan(x: CanvasRenderingContext2D, cx: number, cy: number, r0: number, r1: number, n: number, style: string | CanvasGradient, width: number) {
  x.save();
  x.strokeStyle = style;
  x.lineWidth = width;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    x.stroke();
  }
  x.restore();
}

function spaced(x: CanvasRenderingContext2D, text: string, cx: number, cy: number, font: string, spacing: number, maxW: number) {
  x.font = font;
  const chars = [...text];
  const widths = chars.map((ch) => x.measureText(ch).width);
  let total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  const k = total > maxW ? maxW / total : 1;
  total *= k;
  let px = cx - total / 2;
  x.save();
  x.textAlign = 'left';
  chars.forEach((ch, i) => {
    x.save();
    x.translate(px, cy);
    x.scale(k, 1);
    x.fillText(ch, 0, 0);
    x.restore();
    px += (widths[i]! + spacing) * k;
  });
  x.restore();
}

/** the card's cover (what lies face down on the deck): gilded sunburst, stepped diamonds and a medallion */
export function drawCardBack(c: HTMLCanvasElement, look: CardLook) {
  c.width = CARD_W;
  c.height = CARD_H;
  const x = c.getContext('2d')!;
  const W = CARD_W;
  const H = CARD_H;
  decoBody(x, W, H, look.color);
  const gd = gold(x, 0, H);
  const cx = W / 2;
  const cy = H / 2;
  // full sunburst, clipped to the inner frame
  x.save();
  chamfer(x, 44, 44, W - 44, H - 44, 20);
  x.clip();
  x.globalAlpha = 0.28;
  fan(x, cx, cy, 150, 900, 36, gd, 3);
  x.translate(cx, cy);
  x.scale(1, -1);
  fan(x, 0, 0, 150, 900, 36, gd, 3);
  x.restore();
  // stepped diamonds
  x.strokeStyle = gd;
  for (const [s, lw] of [
    [250, 5],
    [228, 2],
    [196, 2],
  ] as const) {
    x.lineWidth = lw;
    x.beginPath();
    x.moveTo(cx, cy - s * 1.25);
    x.lineTo(cx + s, cy);
    x.lineTo(cx, cy + s * 1.25);
    x.lineTo(cx - s, cy);
    x.closePath();
    x.stroke();
  }
  // medallion in the deck colour
  const rg = x.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, 130);
  rg.addColorStop(0, shade(look.color, 0.35));
  rg.addColorStop(1, shade(look.color, -0.35));
  x.fillStyle = rg;
  x.beginPath();
  x.arc(cx, cy, 124, 0, Math.PI * 2);
  x.fill();
  x.lineWidth = 9;
  x.strokeStyle = gd;
  x.stroke();
  x.lineWidth = 2;
  x.beginPath();
  x.arc(cx, cy, 104, 0, Math.PI * 2);
  x.stroke();
  x.fillStyle = IVORY;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 170px Georgia, serif';
  x.shadowColor = 'rgba(0,0,0,0.45)';
  x.shadowBlur = 10;
  x.fillText(look.glyph, cx, cy + 10);
  x.shadowBlur = 0;
  // titles
  x.fillStyle = gd;
  spaced(x, 'STADTGOLD', cx, 118, 'bold 34px Georgia, serif', 10, W - 200);
  spaced(x, look.deckName.toUpperCase(), cx, H - 118, 'bold 44px Georgia, serif', 12, W - 180);
}

/** draws the whole face; `card` undefined = a blank face with just the deck glyph */
export function drawCardFace(c: HTMLCanvasElement, look: CardLook, card: stadtgold.Card | undefined, text: string, index: number) {
  c.width = CARD_W;
  c.height = CARD_H;
  const x = c.getContext('2d')!;
  const W = CARD_W;
  const H = CARD_H;
  const h = hash(card?.id ?? look.deckName);
  // the card's own accent: the deck colour shifted a little per card
  const tint = shade(look.color, ((h % 7) - 3) * 0.05);
  decoBody(x, W, H, tint);
  const gd = gold(x, 0, H);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  // header: glyph medallions either side of the deck name, on black
  x.fillStyle = gd;
  spaced(x, look.deckName.toUpperCase(), W / 2, 92, 'bold 40px Georgia, serif', 10, W - 320);
  for (const px of [92, W - 92]) {
    x.fillStyle = tint;
    x.beginPath();
    x.arc(px, 92, 30, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = gd;
    x.lineWidth = 3;
    x.stroke();
    x.fillStyle = IVORY;
    x.font = 'bold 36px Georgia, serif';
    x.fillText(look.glyph, px, 95);
  }
  // ivory panel with a stepped arch, the fan of the deck colour behind the illustration
  const L = 52;
  const R = W - 52;
  const T = 150;
  const B = H - 112;
  x.fillStyle = IVORY;
  x.beginPath();
  x.moveTo(L, B);
  x.lineTo(L, T + 70);
  x.lineTo(L + 40, T + 70);
  x.lineTo(L + 40, T + 34);
  x.lineTo(L + 90, T + 34);
  // shallow arch over the middle (peak at T)
  const ah = W / 2 - L - 90;
  const ar = (ah * ah + 34 * 34) / 68;
  x.arc(W / 2, T + ar, ar, Math.atan2(34 - ar, -ah), Math.atan2(34 - ar, ah), false);
  x.lineTo(R - 90, T + 34);
  x.lineTo(R - 40, T + 34);
  x.lineTo(R - 40, T + 70);
  x.lineTo(R, T + 70);
  x.lineTo(R, B);
  x.closePath();
  x.fill();
  x.strokeStyle = gd;
  x.lineWidth = 4;
  x.stroke();
  if (!card) {
    x.fillStyle = tint;
    x.font = 'bold 300px Georgia, serif';
    x.fillText(look.glyph, W / 2, H / 2 + 30);
    return;
  }
  x.save();
  x.beginPath();
  x.rect(L, T, R - L, 330);
  x.clip();
  x.globalAlpha = 0.16;
  fan(x, W / 2, 470, 140, 420, 28, tint, 10);
  x.restore();

  illustration(x, card.effect, tint, W / 2, 340);

  // amount badge
  const amt = amountOf(card.effect);
  let textTop = 500;
  if (amt) {
    x.font = 'bold 44px Georgia, serif';
    const bw = Math.min(R - L - 40, x.measureText(amt.text).width + 70);
    x.fillStyle = amt.good ? '#2f7d3b' : '#b23a30';
    chamfer(x, W / 2 - bw / 2, 492, W / 2 + bw / 2, 562, 16);
    x.fill();
    x.strokeStyle = gd;
    x.lineWidth = 3;
    x.stroke();
    x.fillStyle = '#ffffff';
    x.fillText(amt.text, W / 2, 529, bw - 30);
    textTop = 580;
  }
  // the text, as large as fits
  x.fillStyle = '#1d1a14';
  let size = 48;
  let lines: string[] = [];
  const room = B - 24 - textTop;
  for (; size >= 24; size -= 2) {
    x.font = `600 ${size}px Georgia, serif`;
    lines = wrap(x, text, R - L - 60);
    // every line must fit across too (a long word like "Schornsteinfeger-Rechnung:" cannot wrap)
    if (lines.length * size * 1.22 <= room && lines.every((l) => x.measureText(l).width <= R - L - 60)) break;
  }
  const lh = size * 1.22;
  const y0 = textTop + room / 2 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh, R - L - 40));
  // footer on the lacquer
  x.fillStyle = gd;
  spaced(x, `STADTGOLD  ·  Nr. ${String(index + 1).padStart(2, '0')}`, W / 2, H - 70, 'bold 22px Georgia, serif', 5, W - 220);
}
/** the card's index in its deck (for the "Nr." on the face) */
export function cardIndex(board: stadtgold.Board, deck: stadtgold.DeckId, id: string) {
  return Math.max(0, (deck === 'chance' ? board.chance : board.community).findIndex((c) => c.id === id));
}
