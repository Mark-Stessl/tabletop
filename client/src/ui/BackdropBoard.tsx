// The picture behind the menus before (or instead of) the live 3D board: a sharp still of the game's own
// room. The 3D board is mounted only once the browser is idle, so the page answers right away instead of
// stalling while three.js starts up; on weak devices, with data saver or reduced motion the still stays.
// Games without a live board (Schnappalarm, Eichhörnchenalarm, Zinnenwacht) always show the still.

import { useVeiled } from './curtain/veiled';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LOW_POWER } from '../scene/quality';
import { BoxLid } from './BoxLid';
import { EASE_OUT } from './common';
import bear from './backdrops/crocodoc-bear.webp';
import croco from './backdrops/crocodoc-croco.webp';
import dragon from './backdrops/crocodoc-dragon.webp';
import lion from './backdrops/crocodoc-lion.webp';
import eichhoernchen from './backdrops/eichhoernchen.webp';
import farbblitz from './backdrops/farbblitz.webp';
import bachlauf from './backdrops/hoppel-bachlauf.webp';
import schlucht from './backdrops/hoppel-schlucht.webp';
import waldlicht from './backdrops/hoppel-waldlicht.webp';
import hafenstadt from './backdrops/mensch-hafenstadt.webp';
import mensch from './backdrops/mensch.webp';
import stadtgold from './backdrops/stadtgold.webp';
import zinnenwacht from './backdrops/zinnenwacht.webp';
import orakel from './home/shots/orakel.webp';
import seeschlacht from './seeschlacht/bridge.webp';

const PICTURES: Record<string, string> = { mensch, 'mensch-harbour': hafenstadt, stadtgold, farbblitz, 'hoppel-stump': waldlicht, 'hoppel-bach': bachlauf, 'hoppel-schlucht': schlucht, orakel, seeschlacht, eichhoernchen, zinnenwacht, 'crocodoc-croco': croco, 'crocodoc-bear': bear, 'crocodoc-lion': lion, 'crocodoc-dragon': dragon };

/** true once the page is idle (plus a short pause); stays false on devices that should skip 3D */
export function useIdleMount(delay = 600): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    // phones and weak devices keep the still picture: behind the panels a live 3D board only costs battery
    const lite = LOW_POWER || window.matchMedia('(prefers-reduced-motion: reduce)').matches || nav.connection?.saveData === true || (nav.deviceMemory ?? 8) <= 2;
    if (lite) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      timer = setTimeout(() => setOn(true), delay);
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(go, { timeout: 2500 });
      return () => {
        window.cancelIdleCallback(id);
        clearTimeout(timer);
      };
    }
    timer = setTimeout(go, 300);
    return () => clearTimeout(timer);
  }, [delay]);
  return on;
}

const kept = new Map<string, HTMLImageElement>();
/** fetches the stills of a game while you still look at its page in the menu */
export function warmStills(kind: string) {
  if (LOW_POWER) return;
  for (const [name, url] of Object.entries(PICTURES)) {
    if ((name !== kind && !name.startsWith(`${kind}-`)) || kept.has(url)) continue;
    const img = Object.assign(new Image(), { src: url });
    kept.set(url, img);
    void img.decode().catch(() => kept.delete(url));
  }
}

/** the still behind the menus; a new one fades in over the old one */
export function BackdropBoard({ kind = 'mensch', animal = 'croco', map = 'stump' }: { kind?: string; animal?: string; map?: string }) {
  // the other maps' pictures come along, so that changing the map never shows an empty background
  useEffect(() => warmStills(kind), [kind]);
  // phones: the still lid of the game's box
  if (LOW_POWER) return <BoxLid kind={kind} />;
  const src = PICTURES[kind === 'crocodoc' ? `crocodoc-${animal}` : kind === 'hoppel' ? `hoppel-${map}` : kind === 'mensch' && map === 'harbour' ? 'mensch-harbour' : kind] ?? mensch;
  return (
    <div className="bd-board absolute inset-0 overflow-hidden bg-[#17110c]" data-kind={kind} aria-hidden>
      <AnimatePresence initial={false}>
        <Still key={src} src={src} />
      </AnimatePresence>
    </div>
  );
}

function Still({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  const veiled = useVeiled();
  return (
    <motion.img
      src={src}
      alt=""
      draggable={false}
      className="absolute inset-0 size-full object-cover"
      onLoad={() => setLoaded(true)}
      initial={{ opacity: 0 }}
      animate={{ opacity: loaded ? 1 : 0, transition: { duration: veiled ? 0 : 0.5, ease: EASE_OUT } }}
      exit={{ opacity: 0, transition: veiled ? { duration: 0 } : { duration: 0.3, delay: 0.6 } }}
    />
  );
}
