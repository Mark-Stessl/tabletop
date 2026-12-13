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
  for (const left of [true, false]) {
    const x = left ? 30 : 210;
    c.fillStyle = left ? '#f2dfd5' : '#f9e9b6';
    c.strokeStyle = left ? '#9c4735' : '#947338';
    c.beginPath();
    c.arc(x, 60, 31, 0, Math.PI * 2);
    c.fill();
    c.setLineDash([2, 3]);
    c.lineWidth = 3;
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = left ? '#682c25' : '#4c391c';
    c.font = 'bold 40px Georgia';
    c.fillText(String(left ? guest.time : guest.fee), x + (left ? 1 : -1), 77);
  }
  c.restore();
}
