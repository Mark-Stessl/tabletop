// "Was ist neu?": one patch a day. What is noted today appears once the day is over, all of it together.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import type Patches from 'virtual:patches';
import { ALL_GAMES } from './games';
import './news.css';

type Days = typeof Patches;
type Kind = Days[number]['games'][number]['notes'][number][0];
const NAMES: Record<Kind, string> = { neu: 'Neu', besser: 'Besser', fix: 'Fix' };
const TABS: [Kind | 'alles', string][] = [['alles', 'Alles'], ['neu', 'Neu'], ['besser', 'Verbessert'], ['fix', 'Fixes']];
const SEEN = 'tabletop.news';
/** how many lines of a game show at first */
const FIRST = 4;

const day = (date: string, long = false) => new Date(`${date}T12:00:00`).toLocaleDateString('de-DE', { weekday: long ? 'long' : undefined, day: 'numeric', month: 'long' });
const pad = (n: number) => String(n).padStart(2, '0');
const load = () =>
  import('virtual:patches').then((m) => {
    const d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return m.default.filter((p) => p.date < today);
  });
const read = () => {
  try {
    return localStorage.getItem(SEEN) ?? '';
  } catch {
    return '';
  }
};

export function News({ className }: { className: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [days, setDays] = useState<Days>([]), [open, setOpen] = useState(false), [seen, setSeen] = useState(read);
  useEffect(() => {
    // not before the page stands
    const t = setTimeout(() => void load().then(setDays, () => undefined), 1500);
    return () => clearTimeout(t);
  }, []);
  const latest = days[0]?.date ?? '';
  const show = () => {
    setOpen(true);
    box.current?.showModal();
    if (!latest) return void load().then(setDays, () => undefined);
    setSeen(latest);
    try {
      localStorage.setItem(SEEN, latest);
    } catch {
      /* private window: the dot comes back */
    }
  };
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label="Was ist neu?" onClick={show} className={`news-knopf ${className}`}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M12 3l2.2 6.3L21 12l-6.800 2.700L12 21l-2.200-6.300L3 12l6.800-2.700z" /></svg>
        <span>Was ist neu?</span>
        {latest > seen && <i aria-label="Neuer Patch" />}
      </button>
      <dialog ref={box} className="news" aria-label="Was ist neu?" onClose={() => setOpen(false)} onPointerDown={(e) => e.target === e.currentTarget && box.current?.close()}>
        {open && <Sheet days={days} close={() => box.current?.close()} />}
      </dialog>
    </>
  );
}

function Sheet({ days, close }: { days: Days; close(): void }) {
  const [tab, setTab] = useState<Kind | 'alles'>('alles'), [more, setMore] = useState<ReadonlySet<string>>(new Set());
  const list = days
    .map((d) => ({ ...d, games: d.games.map((g) => ({ ...g, notes: g.notes.filter((n) => tab === 'alles' || n[0] === tab) })).filter((g) => g.notes.length) }))
    .filter((d) => d.games.length);
  return (
    <section>
      <header>
        <div>
          <h2>Was ist neu?</h2>
          {days[0] && <small>Letzter Patch: {day(days[0].date)}, Version {days[0].v.slice(1)}</small>}
        </div>
        <nav>
          {TABS.map(([id, t]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {tab === id && <motion.i layoutId="news-tab" transition={{ type: 'spring', duration: 0.4, bounce: 0.2 }} />}
              <span>{t}</span>
            </button>
          ))}
        </nav>
        <button type="button" className="zu" aria-label="Schließen" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>
      <div className="news-rolle" key={tab}>
        {list.map((d) => (
          <div key={d.date} className="news-tag">
            <h3>{day(d.date, true)}{d.title && <em>{d.title}</em>}</h3>
            {d.games.map((g) => {
              const game = ALL_GAMES.find((x) => x.name === g.name), id = d.date + g.name, all = more.has(id) || g.notes.length <= FIRST + 1;
              return (
                <article key={g.name} style={game && ({ '--c': game.color } as CSSProperties)}>
                  {game ? <img src={game.thumb} alt="" loading="lazy" style={{ objectPosition: game.focus }} /> : <span className="news-wuerfel" aria-hidden><i /><i /><i /><i /><i /></span>}
                  <div>
                    <h4>{game?.name ?? 'Für alle Spiele'}</h4>
                    <ul>{(all ? g.notes : g.notes.slice(0, FIRST)).map(([k, t]) => <li key={t}><b data-k={k}>{NAMES[k]}</b><span>{t}</span></li>)}</ul>
                    {!all && <button type="button" onClick={() => setMore(new Set(more).add(id))}>{g.notes.length - FIRST} weitere zeigen</button>}
                  </div>
                </article>
              );
            })}
          </div>
        ))}
        {!list.length && <p>Hier steht noch nichts.</p>}
      </div>
    </section>
  );
}
