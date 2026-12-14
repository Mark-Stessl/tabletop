import { pecunia as P } from '@tabletop/shared';
import { guestName } from './guests';

// Both the 3D table and the inspector use the same print at 240 × 320 design units.
export function printGuest(
  c: CanvasRenderingContext2D,
  guest: P.Guest,
  atlas: HTMLImageElement,
  active = false,
) {
  const row = P.groups.indexOf(guest.group),
    col = guest.id % 4;

  const ink = ['#80211d', '#175452', '#77401f', '#57315e'][row];
  c.save();
  c.textAlign = 'center';
  c.fillStyle = ink;
  c.fillRect(0, 0, 240, 320);
  c.beginPath();
  c.roundRect(10, 10, 220, 300, 8);
  c.clip();
  const wash = c.createLinearGradient(0, 0, 190, 320);
  wash.addColorStop(0, '#eed4a5');
  wash.addColorStop(0.52, '#fff9e9');
  wash.addColorStop(1, '#edd0a0');
  c.fillStyle = wash;
  c.fillRect(0, 0, 240, 320);
  c.globalCompositeOperation = 'multiply';
  const w = atlas.naturalWidth / 4,
    h = atlas.naturalHeight / 4;
  c.drawImage(atlas, col * w + 2, row * h + 2, w - 4, h - 4, 10, 43, 220, 220);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = ink;
  c.fillRect(10, 10, 220, 31);
  c.fillRect(10, 266, 220, 44);
  c.strokeStyle = '#d5a052';
  c.lineWidth = 1.5;
  for (const y of [41, 266]) {
    c.beginPath();
    c.moveTo(10, y);
    c.lineTo(230, y);
    c.stroke();
  }
  c.fillStyle = '#ffefbf';
  c.font = 'bold 22px Georgia';
  c.fillText(guestName(guest).toUpperCase().split('').join(' '), 120, 33, 186);
  c.font = 'bold 23px Georgia';
  c.fillText(guest.group.toUpperCase().split('').join(' '), 120, 295, 178);
  valueSeal(c, 39, guest.time, false);
  valueSeal(c, 201, guest.fee, true);
  c.restore();
  cardBorder(c, ink, active);
}
// A complete enamel counter and struck coin, inside the printable area.
function valueSeal(c: CanvasRenderingContext2D, x: number, value: number, gold: boolean) {
  c.save();
  c.translate(x, 70);
  const disk = (r: number, fill: string | CanvasGradient, y = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(0, y, r, 0, Math.PI * 2);
    c.fill();
  };
  const metal = c.createLinearGradient(-18, -24, 14, 24);
  ['#fff0ae', '#b5782e', '#fff3b1', '#c3842e', '#88501a'].forEach((col, i) => metal.addColorStop(i / 4, col));
  disk(26, '#48250644', 2);
  disk(26, '#743c19');
  disk(24.8, metal);
  disk(22, gold ? '#bc7a21' : '#681410');
  const enamel = c.createRadialGradient(-7, -12, 1, 1, 0, 22);
  enamel.addColorStop(0, gold ? '#fff5b0' : '#cf462b');
  enamel.addColorStop(1, gold ? '#efb846' : '#8c1b13');
  disk(20, enamel);
  for (let i = 0; i < 24; i++) {
    c.rotate(Math.PI / 12);
    disk(0.94, '#ffecac', 22.6);
  }
  c.font = 'bold 32px Arial, sans-serif';
  c.textAlign = 'center';
  const label = String(value),
    box = c.measureText(label);
  const cx = (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2;
  const cy = (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  c.fillStyle = gold ? '#fff4b7' : '#4c100e';
  c.fillText(label, cx, cy + 1.25);
  c.fillStyle = gold ? '#512506' : '#fff7dd';
  c.fillText(label, cx, cy);
  c.restore();
}
// Gilt borders are printed once per texture, not rendered as extra meshes.
export function cardBorder(c: CanvasRenderingContext2D, dye: string, active = false) {
  c.save();
  const gold = c.createLinearGradient(0, 0, 180, 320);
  ['#fff0ac', '#bd7931', '#ffdc7f', '#b5712b', '#ffe39b'].forEach((v, i) => gold.addColorStop(i / 4, v));
  function rim(inset: number, width: number, color: string | CanvasGradient) {
    c.beginPath();
    c.roundRect(inset, inset, 240 - 2 * inset, 320 - 2 * inset, Math.max(3, 14 - inset * 0.62));
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  rim(5, 11, active ? '#ffcd32' : dye);
  rim(1.7, 1.8, active ? '#fff5b7' : gold);
  rim(9.4, 1.8, gold);
  rim(11, 1.2, dye);
  c.fillStyle = active ? dye : '#ffe3a2';
  for (const x of [5.5, 234.5]) {
    for (let y = 22; y < 306; y += 12) {
      c.beginPath();
      c.moveTo(x, y - 3.5);
      c.lineTo(x + 2.1, y);
      c.lineTo(x, y + 3.5);
      c.lineTo(x - 2.1, y);
      c.fill();
    }
  }
  for (const x of [0, 240])
    for (const y of [0, 320]) {
      c.save();
      c.translate(x, y);
      c.scale(x ? -1 : 1, y ? -1 : 1);
      c.fillStyle = dye;
      c.beginPath();
      c.moveTo(6, 28);
      c.lineTo(6, 10);
      c.lineTo(10, 6);
      c.lineTo(28, 6);
      c.closePath();
      c.fill();
      c.strokeStyle = '#ffdc87';
      c.lineWidth = 1.5;
      c.stroke(new Path2D('M8 28L8 9L28 9 M9 26L26 9'));
      c.fillStyle = '#ffdc87';
      c.fillRect(11, 12, 4, 4);
      c.restore();
    }
  c.restore();
}
