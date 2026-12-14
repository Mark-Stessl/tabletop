import { pecunia as P } from '@tabletop/shared';
import { imageIndex } from '../../ui/pecunia/Actions';
import { cardBorder } from './printGuest';

/** every card that is not a guest: card backs, the deck tops and action cards, on 240 x 320 units */
export function paintCard(
  c: CanvasRenderingContext2D,
  symbols: HTMLImageElement,
  { back, label, action, active }: { back?: string; label?: string; action?: P.Trick; active?: boolean },
) {
  const paper = c.createLinearGradient(0, 0, 200, 300);
  paper.addColorStop(0, back || '#efd7a1');
  paper.addColorStop(0.4, back || '#fff7df');
  paper.addColorStop(1, back || '#f4e1b5');
  c.fillStyle = paper;
  c.fillRect(0, 0, 240, 320);
  c.strokeStyle = active ? '#ffbf05' : back ? '#edb554' : '#95582f';
  c.lineWidth = active ? 7 : 2;
  c.beginPath();
  c.roundRect(6, 6, 228, 308, 11);
  c.stroke();
  if (back) {
    c.save();
    c.strokeStyle = '#ffde9238';
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(12, 12, 216, 296, 8);
    c.clip();
    for (let n = -320; n < 600; n += 18) {
      c.beginPath();
      c.moveTo(n, 0);
      c.lineTo(n + 320, 320);
      c.moveTo(n, 0);
      c.lineTo(n - 320, 320);
      c.stroke();
    }
    c.restore();
  }
  c.textAlign = 'center';
  c.fillStyle = back ? '#edb554' : '#35170f';
  {
    const icon = action ? imageIndex[action] : label === 'ROMA' ? 11 : 10;
    const w = symbols.naturalWidth / 4,
      h = symbols.naturalHeight / 3;
    c.save();
    if (back) {
      c.strokeStyle = '#e5b55d';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(14, 14, 212, 292, 7);
      c.stroke();
      c.fillStyle = back;
      c.fillRect(20, 239, 200, 48);
      c.fillStyle = '#edb554';
      for (const x of [32, 208])
        for (const y of [32, 288]) {
          c.save();
          c.translate(x, y);
          c.rotate(Math.PI / 4);
          c.fillRect(-6, -6, 12, 12);
          c.restore();
        }
      c.beginPath();
      c.arc(120, 142, 88, 0, Math.PI * 2);
      c.clip();
    } else c.globalCompositeOperation = 'multiply';
    if (action) c.filter = 'grayscale(85%)';
    c.drawImage(symbols, w * (icon % 4), h * Math.floor(icon / 4), w, h, 26, 48, 188, 188);
    c.restore();
    if (action) {
      c.fillStyle = '#e8c995';
      c.fillRect(10, 236, 220, 53);
      c.fillStyle = '#402414';
      c.font = 'bold 25px Georgia';
      c.fillText(label ?? '', 120, 270, 205);
      c.fillStyle = '#762d19';
      c.font = 'bold 17px Georgia';
      c.fillText('ACTIO', 120, 34);
      c.fillText(P.tricks[action][2] + '×', 205, 305);
      cardBorder(c, '#832318');
    } else {
      c.font = 'bold 30px Georgia';
      c.fillText(label ?? '', 120, 275, 198);
    }
  }
}
