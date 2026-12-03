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
  return `rgb(${f((n >> 16) & 255)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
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

/** background pattern inside the frame, one of four, turned / spaced by the card's hash */
function pattern(x: CanvasRenderingContext2D, h: number, color: string, W: number, H: number) {
  x.save();
  x.strokeStyle = color;
  x.fillStyle = color;
  x.globalAlpha = 0.09;
  x.lineWidth = 2;
  const kind = h % 4;
  const step = 26 + (h >> 4) % 18;
  if (kind === 0) {
    // sunburst from the illustration
    const n = 28 + ((h >> 3) % 20);
    for (let i = 0; i < n; i += 2) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      x.beginPath();
      x.moveTo(W / 2, 330);
      x.arc(W / 2, 330, 900, a0, a1);
      x.fill();
    }
  } else if (kind === 1) {
    // diamonds
    for (let y = 0; y < H + step; y += step)
      for (let xx = (y / step) % 2 ? step / 2 : 0; xx < W + step; xx += step) {
        x.beginPath();
        x.moveTo(xx, y - step / 3);
        x.lineTo(xx + step / 3, y);
        x.lineTo(xx, y + step / 3);
        x.lineTo(xx - step / 3, y);
        x.fill();
      }
  } else if (kind === 2) {
    // guilloche rings
    for (let k = 0; k < 22; k++) {
      x.beginPath();
      x.ellipse(W / 2, 330, 120 + k * 9, 60 + k * 5, (k * Math.PI) / 22 + h, 0, Math.PI * 2);
      x.stroke();
    }
  } else {
    // diagonal stripes
    x.translate(W / 2, H / 2);
    x.rotate(((h >> 5) % 2 ? 1 : -1) * 0.6);
    for (let i = -H; i < H; i += step) x.fillRect(i, -H, step / 2.4, H * 2);
  }
  x.restore();
}

function corner(x: CanvasRenderingContext2D, cx: number, cy: number, sx: number, sy: number, color: string) {
  x.save();
  x.translate(cx, cy);
  x.scale(sx, sy);
  x.strokeStyle = color;
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(0, 60);
  x.quadraticCurveTo(0, 0, 60, 0);
  x.moveTo(14, 60);
  x.quadraticCurveTo(14, 14, 60, 14);
  x.stroke();
  x.fillStyle = color;
  x.beginPath();
  x.arc(22, 22, 6, 0, Math.PI * 2);
  x.fill();
  x.restore();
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
      for (let i = 0; i < 4; i++) x.fillRect(-56 + i * 32, -84, 22, 26);
      x.fillStyle = light;
      x.fillRect(-28, -30, 56, 60);
      x.fillStyle = dark;
      for (let i = 0; i < 4; i++) x.fillRect(-24 + i * 15, -30, 6, 60);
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

/** draws the whole face; `card` undefined = a blank face with just the deck glyph */
export function drawCardFace(c: HTMLCanvasElement, look: CardLook, card: stadtgold.Card | undefined, text: string, index: number) {
  c.width = CARD_W;
  c.height = CARD_H;
  const x = c.getContext('2d')!;
  const W = CARD_W;
  const H = CARD_H;
  const h = hash(card?.id ?? look.deckName);
  // the card's own tint: the deck colour shifted a little per card
  const tint = shade(look.color, ((h % 7) - 3) * 0.06);
  const dark = shade(look.color, -0.5);
  // outer frame and paper
  x.fillStyle = tint;
  x.beginPath();
  x.roundRect(0, 0, W, H, 34);
  x.fill();
  const paper = x.createLinearGradient(0, 0, 0, H);
  paper.addColorStop(0, '#fffaf0');
  paper.addColorStop(1, '#f1e6cf');
  x.fillStyle = paper;
  x.beginPath();
  x.roundRect(22, 22, W - 44, H - 44, 22);
  x.fill();
  x.save();
  x.beginPath();
  x.roundRect(22, 22, W - 44, H - 44, 22);
  x.clip();
  pattern(x, h, tint, W, H);
  x.restore();
  x.strokeStyle = dark;
  x.lineWidth = 3;
  x.beginPath();
  x.roundRect(36, 36, W - 72, H - 72, 16);
  x.stroke();
  corner(x, 46, 46, 1, 1, tint);
  corner(x, W - 46, 46, -1, 1, tint);
  corner(x, 46, H - 46, 1, -1, tint);
  corner(x, W - 46, H - 46, -1, -1, tint);

  x.textAlign = 'center';
  x.textBaseline = 'middle';
  if (!card) {
    x.fillStyle = tint;
    x.font = 'bold 340px Georgia, serif';
    x.fillText(look.glyph, W / 2, H / 2 + 16);
    return;
  }
  // header ribbon with the deck name and the card number
  x.fillStyle = tint;
  x.beginPath();
  x.moveTo(60, 70);
  x.lineTo(W - 60, 70);
  x.lineTo(W - 84, 108);
  x.lineTo(W - 60, 146);
  x.lineTo(60, 146);
  x.lineTo(84, 108);
  x.closePath();
  x.fill();
  x.fillStyle = '#fffaf0';
  x.font = 'bold 40px Georgia, serif';
  x.fillText(`${look.glyph}  ${look.deckName.toUpperCase()}  ${look.glyph}`, W / 2, 110, W - 200);
  x.fillStyle = dark;
  x.font = 'italic 24px Georgia, serif';
  x.fillText(`Nr. ${String(index + 1).padStart(2, '0')}`, W / 2, 176);

  illustration(x, card.effect, tint, W / 2, 340);

  // amount badge
  const amt = amountOf(card.effect);
  let textTop = 500;
  if (amt) {
    x.font = 'bold 44px Georgia, serif';
    const bw = Math.min(W - 120, x.measureText(amt.text).width + 70);
    x.fillStyle = amt.good ? '#3f9a4a' : '#c8453a';
    x.beginPath();
    x.roundRect(W / 2 - bw / 2, 492, bw, 70, 35);
    x.fill();
    x.fillStyle = '#ffffff';
    x.fillText(amt.text, W / 2, 529, bw - 30);
    textTop = 580;
  }
  // the text, as large as fits
  x.fillStyle = '#2a2418';
  let size = 48;
  let lines: string[] = [];
  const room = H - 90 - textTop;
  for (; size >= 26; size -= 2) {
    x.font = `600 ${size}px Georgia, serif`;
    lines = wrap(x, text, W - 130);
    if (lines.length * size * 1.22 <= room) break;
  }
  const lh = size * 1.22;
  const y0 = textTop + room / 2 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh));
  // footer
  x.fillStyle = dark;
  x.font = 'bold 20px Georgia, serif';
  x.fillText('· STADTGOLD ·', W / 2, H - 62);
}

/** the card's index in its deck (for the "Nr." on the face) */
export function cardIndex(board: stadtgold.Board, deck: stadtgold.DeckId, id: string) {
  return Math.max(0, (deck === 'chance' ? board.chance : board.community).findIndex((c) => c.id === id));
}
