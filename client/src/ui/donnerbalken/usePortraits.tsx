// The winners' podium lives in the frame, the profile figures live out here. Every seat's round picture (as in
// the lobby) is drawn once into a PNG and handed over.

import { useEffect, useRef, useState } from 'react';
import type { FbSeat, RoomInfo } from '@tabletop/shared';
import { BotIcon } from '../common';
import { AVATARS } from '../profile/avatars';
import { faceColor, SeatFace } from '../profile/SeatFace';

const SIZE = 364;
const PAINTED = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'stop-color', 'filter', 'color'];

const asDataUrl = async (href: string) => {
  const blob = await (await fetch(href)).blob();
  return new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = fail;
    reader.readAsDataURL(blob);
  });
};

/** an svg on the page as a picture of its own: styles written out, linked pictures packed in */
async function picture(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = [svg, ...svg.querySelectorAll('*')];
  [copy, ...copy.querySelectorAll('*')].forEach((el, i) => {
    const style = getComputedStyle(from[i]!);
    for (const p of PAINTED) (el as SVGElement).style.setProperty(p, style.getPropertyValue(p));
  });
  for (const image of copy.querySelectorAll('image')) image.setAttribute('href', await asDataUrl(image.getAttribute('href')!));
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(SIZE));
  copy.setAttribute('height', String(SIZE));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  return img;
}

async function portrait(node: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  c.beginPath();
  c.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = node.dataset.back!;
  c.fillRect(0, 0, SIZE, SIZE);
  const svg = node.querySelector('svg');
  if (svg) {
    const drawn = await picture(svg);
    let size = SIZE * 0.56;
    if (!node.dataset.icon) {
      // the same medal as in the lobby: a light plate inside a ring in the player's colour
      const plate = c.createRadialGradient(SIZE / 2, SIZE * 0.35, 0, SIZE / 2, SIZE / 2, SIZE / 2);
      plate.addColorStop(0, '#fff8e6');
      plate.addColorStop(1, '#efe4c8');
      c.beginPath();
      c.arc(SIZE / 2, SIZE / 2, SIZE * 0.455, 0, Math.PI * 2);
      c.clip();
      c.fillStyle = plate;
      c.fillRect(0, 0, SIZE, SIZE);
      size = SIZE * (node.dataset.round ? 0.91 : 0.79);
    }
    c.drawImage(drawn, (SIZE - size) / 2, (SIZE - size) / 2, size, size);
  } else {
    c.fillStyle = '#fff';
    c.font = `900 ${SIZE * 0.46}px 'Palatino Linotype', Palatino, serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(node.textContent ?? '', SIZE / 2, SIZE * 0.53);
  }
  return canvas.toDataURL('image/png');
}

/** `stage` has to be on the page (unseen); `pictures` is by player id and fills in a moment later */
export function usePortraits(seats: FbSeat[], looks: RoomInfo['looks']) {
  const host = useRef<HTMLDivElement>(null);
  const [pictures, setPictures] = useState<Record<string, string>>({});
  const key = seats.map((s) => `${s.id}:${s.name}:${s.color}:${looks?.[s.id]?.join('.') ?? ''}`).join('|');

  useEffect(() => {
    let off = false;
    const nodes = [...(host.current?.querySelectorAll<HTMLElement>('[data-face]') ?? [])];
    void Promise.all(nodes.map(async (n) => [n.dataset.face!, await portrait(n).catch(() => '')] as const)).then((all) => {
      if (!off) setPictures(Object.fromEntries(all.filter(([, url]) => url)));
    });
    return () => {
      off = true;
    };
  }, [key]);

  const stage = (
    <div ref={host} aria-hidden className="invisible absolute size-0 overflow-hidden">
      {seats.map((seat) => (
        <span key={seat.id} data-face={seat.id} data-back={faceColor(looks?.[seat.id]) ?? seat.color} data-round={AVATARS[looks?.[seat.id]?.[0] ?? -1]?.round ? '1' : undefined} data-icon={seat.isBot && !looks?.[seat.id] ? '1' : undefined}>
          <SeatFace look={looks?.[seat.id]}>{seat.isBot ? <BotIcon size={28} /> : seat.name.slice(0, 1).toUpperCase()}</SeatFace>
        </span>
      ))}
    </div>
  );
  return { stage, pictures };
}
