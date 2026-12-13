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

  const ink = '#27344b';
  c.save();
  c.textAlign = 'center';
  c.fillStyle = active ? '#ffcd32' : '#fffdf7';
  c.fillRect(0, 0, 240, 320);
  c.beginPath();
  c.roundRect(10, 10, 220, 300, 8);
  c.clip();
  const wash = c.createLinearGradient(0, 0, 190, 320);
  wash.addColorStop(0, '#e5e8e9');
  wash.addColorStop(0.52, '#fffefa');
  wash.addColorStop(1, '#eee9df');
  c.fillStyle = wash;
  c.fillRect(0, 0, 240, 320);
  c.globalCompositeOperation = 'multiply';
  const w = atlas.naturalWidth / 4,
    h = atlas.naturalHeight / 4;
  c.drawImage(atlas, col * w + 2, row * h + 2, w - 4, h - 4, 10, 43, 220, 220);
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = '#647388';
  c.lineWidth = 1.5;
  for (const y of [41, 266]) {
    c.beginPath();
    c.moveTo(10, y);
    c.lineTo(230, y);
    c.stroke();
  }
  c.fillStyle = ink;
  c.font = 'bold 22px Georgia';
  c.fillText(guestName(guest).toUpperCase().split('').join(' '), 120, 33, 202);
  c.font = 'bold 23px Georgia';
  c.fillText(guest.group.toUpperCase().split('').join(' '), 120, 295, 205);
  valueSeal(c, 39, guest.time, false);
  valueSeal(c, 201, guest.fee, true);
  c.restore();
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
