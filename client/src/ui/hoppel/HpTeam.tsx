// Before the first card: everybody chooses four of the six rabbits. The chosen ones hop onto four
// stumps, the panel below shows all six. Keys 1 to 6 choose, Enter is done.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useGLTF } from '@react-three/drei';
import { hoppel } from '@tabletop/shared';
import type * as THREE from 'three';
import modelUrl from '../../scene/hoppel/models/waldlicht.glb?url';
import { portraits } from '../../scene/hoppel/portrait';
import { play } from '../../audio/sound';
import { EASE_OUT, HAS_KEYS } from '../common';
import { RabbitFace, SKILLS } from './HpSkills';
import './HpTeam.css';

const KEY = 'tabletop.hpTeam';
/** the team of the last game */
function lastTeam(): number[] {
  try {
    const t: unknown = JSON.parse(localStorage.getItem(KEY) ?? '');
    return hoppel.isTeam(t) ? t : [];
  } catch {
    return [];
  }
}

interface Props {
  me: hoppel.Player;
  fur: string;
  /** who still chooses */
  waiting: string[];
  onDone: (team: number[]) => void;
}

export function HpTeam({ me, fur, waiting, onDone }: Props) {
  const { nodes } = useGLTF(modelUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
  const [pics, setPics] = useState<string[] | null>(null);
  /** a kind per stump, null: free */
  const [slots, setSlots] = useState<(number | null)[]>(() => (me.picked ? me.team : Array.from({ length: hoppel.RABBITS }, (_, i) => lastTeam()[i] ?? null)));
  const [shown, setShown] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const done = me.picked || sent;
  const team = slots.filter((k) => k !== null);
  const full = team.length === hoppel.RABBITS;

  // the panel is up first, then the pictures are drawn
  useEffect(() => {
    const t = setTimeout(() => setPics(portraits(nodes, fur, me.color)), 60);
    return () => clearTimeout(t);
  }, [nodes, fur, me.color]);
  // no answer from the room: let me press again
  useEffect(() => {
    if (!sent || me.picked) return;
    const t = setTimeout(() => setSent(false), 6000);
    return () => clearTimeout(t);
  }, [sent, me.picked]);

  const toggle = (k: number) => {
    if (done) return;
    setShown(k);
    const at = slots.indexOf(k);
    const free = slots.indexOf(null);
    if (at < 0 && free < 0) return;
    play(at < 0 ? 'hopLand' : 'lift');
    setSlots(slots.map((s, i) => (i === (at < 0 ? free : at) ? (at < 0 ? k : null) : s)));
  };
  const finish = () => {
    if (done || !full) return;
    localStorage.setItem(KEY, JSON.stringify(team));
    setSent(true);
    onDone(team);
  };
  const keys = useRef({ toggle, finish });
  keys.current = { toggle, finish };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (/^Digit[1-6]$/.test(e.code)) keys.current.toggle(Number(e.code.slice(5)) - 1);
      else if (e.code === 'Enter') {
        e.preventDefault();
        keys.current.finish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const help =
    done ? (waiting.length ? `Warte auf ${waiting.join(', ')} …` : 'Gleich geht es los …')
    : shown !== null ? <><b>{SKILLS[shown]!.name}:</b> {SKILLS[shown]!.text}{full && !slots.includes(shown) && ' Nimm erst einen anderen heraus.'}</>
    : 'Zeig auf einen Hasen, dann siehst du, was er kann.';

  return (
    <motion.div className="hp-team" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
      <div className="hp-team__stumps">
        {slots.map((k, i) => (
          <motion.button key={i} type="button" className="hp-team__stump" disabled={k === null || done} onClick={() => k !== null && toggle(k)} onPointerEnter={() => k !== null && setShown(k)} aria-label={k === null ? 'Freier Platz' : `${SKILLS[k]!.name} herausnehmen`} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0, transition: { type: 'spring', duration: 0.5, bounce: 0.25, delay: i * 0.05 } }}>
            <span className="hp-team__bark" />
            <span className="hp-team__top" />
            <AnimatePresence>
              {k === null ? (
                <motion.span key="free" className="hp-team__free" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>+</motion.span>
              ) : (
                pics && <motion.img key={k} src={pics[k]} alt="" draggable={false} initial={{ opacity: 0, y: -70, scaleY: 1.08 }} animate={{ opacity: 1, y: 0, scaleY: [1.08, 0.9, 1], transition: { y: { type: 'spring', duration: 0.45, bounce: 0.35 }, scaleY: { duration: 0.45, times: [0, 0.55, 1] }, opacity: { duration: 0.12 } } }} exit={{ opacity: 0, y: -26, transition: { duration: 0.16, ease: EASE_OUT } }} />
              )}
            </AnimatePresence>
            <b className="hp-team__name">{k !== null && SKILLS[k]!.name}</b>
          </motion.button>
        ))}
      </div>
      <motion.section className="hp-team__panel" aria-label="Wähl deine 4 Hasen" initial={{ y: 40 }} animate={{ y: 0 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }}>
        <header>
          <span className="grid min-w-0">
            <b className="[font:900_22px/1.2_system-ui,_sans-serif]">{done ? 'Dein Team steht!' : 'Wähl deine 4 Hasen'}</b>
            <small className="hp-team__help" aria-live="polite">{help}</small>
          </span>
          <button type="button" className="hp-pill hp-pill--go flex-none !w-[210px] !h-[54px] !text-[19px]" disabled={!full || done} onClick={finish}>
            {done ? 'Fertig ✓' : full ? 'Fertig' : `Fertig · ${team.length} von 4`}
            {full && !done && HAS_KEYS && <kbd>Enter</kbd>}
          </button>
        </header>
        <div className="flex gap-[10px]">
          {SKILLS.map((s, k) => {
            const on = slots.includes(k);
            return (
              <button key={k} type="button" className="hp-team__tile" data-on={on || undefined} data-off={(full && !on) || undefined} aria-pressed={on} aria-label={`${s.name}: ${s.text}`} disabled={done} onClick={() => toggle(k)} onPointerEnter={() => setShown(k)} onFocus={() => setShown(k)}>
                <span className="hp-team__face" style={{ background: `color-mix(in srgb, ${me.color} 55%, #fff4dc)` }}>
                  <RabbitFace skill={k} size={50} />
                </span>
                <b>{s.name}</b>
                {on ? <i aria-hidden>✓</i> : HAS_KEYS && <kbd>{k + 1}</kbd>}
              </button>
            );
          })}
        </div>
      </motion.section>
    </motion.div>
  );
}
