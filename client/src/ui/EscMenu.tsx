// The menu behind Esc, the same in every game: sound, picture, keys, room, rules, leaving. It only opens when Esc had
// nothing else to do (close a window, drop a selection), also while a game in a page of its own has the keyboard.

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import type { GameId, RoomInfo } from '@tabletop/shared';
import { play, setOff, setVolume, useOff, useSoundMuted, useVolumes, type VolumeChannel } from '../audio/sound';
import { roomLink } from '../net/session';
import { useFriends } from '../net/friends';
import { whoIs } from './friends/FriendsHost';
import { show as openFriends } from './friends/view';
import { copyText } from './common';
import { toggleFullScreen, useFull } from './FullScreen';
import { ALL_GAMES } from './home/games';
import './esc.css';

type Row = [what: string, ...keys: string[]];
/** accent, writing on it, surface; then what the keyboard and the mouse do */
const LOOK: Partial<Record<GameId, { c: string; ink: string; bg: string; keys: Row[]; /** sounds of the room with a slider of their own */ ambient?: boolean }>> = {
  mensch: { c: '#f0b65a', ink: '#3a1e06', bg: '#0e3547', keys: [['Würfeln', 'Leertaste'], ['Boot ziehen', '1', '2', '3', '4'], ['Von oben', 'T'], ['Kamera drehen', 'Ziehen'], ['Näher heran', 'Mausrad']] },
  stadtgold: { c: '#e0ae3a', ink: '#241a02', bg: '#13203a', keys: [['Würfeln, Zug beenden', 'Leertaste'], ['Wichtigster Knopf', 'Enter'], ['Meine Hand', 'H'], ['Figur folgen, Übersicht', 'F', 'O'], ['Von oben', 'T'], ['Freie Kamera', 'C']] },
  farbblitz: { c: '#ffd23a', ink: '#2b2103', bg: '#0e3624', keys: [['Karte ziehen', 'Leertaste']] },
  hoppel: { c: '#eab266', ink: '#3b1e08', bg: '#3a2212', keys: [['Karte ziehen', 'Leertaste'], ['Hase wählen', '1', 'bis', '8'], ['Feld wählen', 'Q', 'W', 'E'], ['Falle legen', 'F'], ['Von oben', 'T'], ['Kamera drehen', 'Ziehen']] },
  orakel: { c: '#e9c77b', ink: '#2a1d05', bg: '#1b1640', keys: [['Kamera drehen', 'Ziehen'], ['Näher heran', 'Mausrad']] },
  crocodoc: { c: '#6bdaf6', ink: '#04263c', bg: '#08395a', keys: [['Zahn drücken', 'Klick'], ['Von oben', 'T'], ['Kamera drehen', 'Ziehen']] },
  eialarm: { c: '#f9c846', ink: '#2c1a04', bg: '#1f1426', keys: [['Mais einstecken', 'Klick'], ['Kiste drehen', 'A', 'D']] },
  seeschlacht: { c: '#58a9ff', ink: '#04162e', bg: '#081b33', keys: [['Schiff drehen', 'R'], ['Feld wählen', 'Pfeiltasten'], ['Bestätigen', 'Enter']] },
  eichhoernchen: { c: '#e0ad62', ink: '#2b1706', bg: '#0f3027', keys: [['Ast ziehen', 'Klick']] },
  zinnenwacht: { c: '#e8b45a', ink: '#2b1a04', bg: '#2a2f34', ambient: true, keys: [['Kamera drehen', 'Ziehen'], ['Näher heran', 'Mausrad']] },
  drachenhort: { c: '#e0b15f', ink: '#261703', bg: '#231d34', ambient: true, keys: [['Stein ziehen', 'Ziehen'], ['Näher heran', 'Mausrad']] },
  donnerbalken: { c: '#e8b04a', ink: '#2c1703', bg: '#33190f', keys: [['Ansicht wechseln', '1', '2', '3'], ['Umsehen', 'Ziehen'], ['Näher heran', 'Mausrad']] },
  krone: { c: '#f2c14e', ink: '#2a1804', bg: '#16242e', keys: [['Angreifen, weiter', 'Leertaste'], ['Karte bewegen', 'Ziehen'], ['Näher heran', 'Mausrad']] },
  wolkenkurbel: { c: '#ffc861', ink: '#2b1503', bg: '#151b3d', keys: [['Würfeln, Karte nehmen', 'Leertaste'], ['Kamera drehen', 'Ziehen'], ['Näher heran', 'Mausrad'], ['Kamera zurück', 'Doppelklick']] },
};
const PLAIN = { c: '#e0ae3a', ink: '#241a02', bg: '#13203a', keys: [] as Row[], ambient: false };

const ICON = {
  play: 'M7 4.5v15l12-7.5z',
  ton: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12',
  stumm: 'M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5',
  bild: 'M3 5h18v11H3zM8 20h8M12 16v4',
  tasten: 'M3 7h18v11H3zM7 11h.01M11 11h.01M15 11h.01M8 14.500h8',
  raum: 'M8 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2 20a6 6 0 0 1 12 0M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500a6 6 0 0 1 4 5.500',
  buch: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14',
  raus: 'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4',
  link: 'M10 14L14 10M8 12L5.500 14.500A3.500 3.500 0 0 0 10.500 19.500L13 17M11 7L13.500 4.500A3.500 3.500 0 0 1 18.500 9.500L16 12',
  ok: 'M5 13l5 5L19 7',
};
const Ico = ({ n }: { n: keyof typeof ICON }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden><path d={ICON[n]} /></svg>;

// ---- what lies open already ----
const frames = () => [...document.querySelectorAll('iframe')].flatMap((f) => { try { return f.checkVisibility() && f.contentDocument ? [f.contentDocument] : []; } catch { return []; } });
const shows = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
const all = (what: string) => [document, ...frames()].flatMap((d) => [...d.querySelectorAll(what)]).filter((e) => !e.closest('.esc') && shows(e));
/** a window that Esc closes first */
const taken = () => all('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]').length > 0;
/** panels folded out; some are so all game long, so it only counts when Esc folds one in */
const panels = () => all('button[aria-expanded=true]').length;
/** the game's own button for its rules */
const rulesButton = () => [document, ...frames()].flatMap((d) => [...d.querySelectorAll<HTMLButtonElement>('button')]).find((b) => !b.closest('.esc') && !b.disabled && /^(regeln|regelbuch|spielregeln anzeigen|regeln anzeigen)$/i.test((b.getAttribute('aria-label') ?? b.textContent ?? '').replace(/[^\p{L} ]/gu, '').trim()) && shows(b));
/** an open rulebook that does not know Esc itself */
const closeRules = () => [...document.querySelectorAll('[role=dialog]')].find((e) => !e.closest('.esc') && /regel/i.test(e.getAttribute('aria-label') ?? '') && shows(e))?.querySelector<HTMLButtonElement>('button[aria-label*="chließen"]')?.click();

// ---- the parts ----
const Line = ({ t, d, children }: { t: string; d?: string; children: ReactNode }) => <div className="row"><div><b>{t}</b>{d && <small>{d}</small>}</div>{children}</div>;
const Switch = ({ on, set, label }: { on: boolean; set(v: boolean): void; label: string }) => <button className="schalter" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)}><i /></button>;

const NAMES: [VolumeChannel, string][] = [['music', 'Musik'], ['sfx', 'Effekte'], ['ambient', 'Umgebung']];
function Sound({ ambient }: { ambient?: boolean }) {
  const vol = useVolumes(), off = useOff(), muted = useSoundMuted();
  return NAMES.slice(0, ambient ? 3 : 2).map(([c, label]) => {
    const silent = muted || off.includes(c), value = Math.round(vol[c] * 100);
    return (
      <div key={c} className="row ton" data-off={silent}>
        <button className="name" aria-pressed={!silent} title={silent ? `${label} einschalten` : `${label} ausschalten`} onClick={() => { setOff(c, !silent); if (silent && c === 'sfx') play('click'); }}><Ico n={silent ? 'stumm' : 'ton'} />{label}</button>
        <input type="range" min={0} max={100} value={value} aria-label={label} style={{ '--v': `${value}%` } as CSSProperties} onChange={(e) => setVolume(c, +e.target.value / 100)} onPointerUp={() => c === 'sfx' && play('click')} />
        <output>{silent ? 'Aus' : value}</output>
      </div>
    );
  });
}

interface Screen { quality: 0 | 1 | 2; calm: boolean }
/** public/screen.js, loaded before everything else */
const screenPrefs = () => (window as unknown as { tabletopScreen?: { get(): Screen; set(part: Partial<Screen>): void } }).tabletopScreen;
function Picture() {
  const full = useFull(), [s, show] = useState<Screen>(() => screenPrefs()?.get() ?? { quality: 2, calm: false });
  const set = (part: Partial<Screen>) => { screenPrefs()?.set(part); show({ ...s, ...part }); };
  return (
    <>
      {document.fullscreenEnabled && <Line t="Vollbild"><Switch label="Vollbild" on={full} set={toggleFullScreen} /></Line>}
      <Line t="Grafik" d="Niedriger läuft flüssiger. Gilt spätestens ab dem nächsten Spiel.">
        <div className="wahl" style={{ '--at': s.quality } as CSSProperties}><i />{['Niedrig', 'Mittel', 'Hoch'].map((t, i) => <button key={t} aria-pressed={i === s.quality} onClick={() => set({ quality: i as 0 | 1 | 2 })}>{t}</button>)}</div>
      </Line>
      <Line t="Weniger Bewegung" d="Ruhigere Kamera und kürzere Animationen"><Switch label="Weniger Bewegung" on={s.calm} set={(calm) => set({ calm })} /></Line>
    </>
  );
}

const Keys = ({ rows }: { rows: Row[] }) => [...rows, ['Dieses Menü', 'Esc'] as Row].map(([t, ...keys]) => <Line key={t} t={t}><span className="tasten">{keys.map((k) => (k === 'bis' ? <em key={k}>{k}</em> : <kbd key={k}>{k}</kbd>))}</span></Line>);

export interface Mate { id: string; name: string; isBot?: boolean; connected?: boolean }
function Room({ room, code, players, me, close }: { room: RoomInfo | null; code: string; players: Mate[]; me: string | null; close(): void }) {
  const { ready } = useFriends();
  const [done, setDone] = useState(false), [open, setOpen] = useState('');
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1800); return () => clearTimeout(t); }, [done]);
  const copy = async () => { const link = roomLink(code); if (await copyText(link)) setDone(true); else setOpen(link); };
  return (
    <>
      <div className="code"><small>Raumcode</small><div aria-label={code}>{[...code].map((c, i) => <i key={i}>{c}</i>)}</div>
        <button className="knopf" onClick={() => void copy()}><span data-on={!done}><Ico n="link" />Link kopieren</span><span data-on={done}><Ico n="ok" />Link kopiert</span></button></div>
      {open && <p className="link">{open}</p>}
      {ready && <Line t="Freunde"><button className="klein" onClick={() => { close(); openFriends({ panel: true }); }}>Einladen</button></Line>}
      {players.map((p) => <Line key={p.id} t={p.name}><span className="wer" data-on={!p.isBot && p.connected !== false}><i />{p.id === me ? 'Du' : p.isBot ? 'Bot' : p.connected === false ? 'Offline' : 'Online'}</span>{ready && room?.people?.[p.id] && <button className="klein" aria-label={`Profil von ${p.name}`} onClick={() => { close(); openFriends({ stage: whoIs(room, p) }); }}>Profil</button>}</Line>)}
    </>
  );
}

/** leaving asks once, in its own place */
function Leave({ go }: { go(): void }) {
  const [sure, set] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => set(false), 4000); return () => clearTimeout(t); }, [sure]);
  return <button className="punkt raus" data-sure={sure} onClick={() => (sure ? go() : set(true))}><Ico n="raus" /><span className="wechsel"><span data-on={!sure}>Spiel verlassen</span><span data-on={sure}>Wirklich verlassen?</span></span></button>;
}

const TABS = [['ton', 'Ton'], ['bild', 'Bild'], ['tasten', 'Steuerung'], ['raum', 'Raum']] as const;

interface Props { room: RoomInfo | null; /** null: on the start page, where Esc only leaves the full screen */ game: GameId | null; code: string; players: Mate[]; me: string | null; playing: boolean; onLeave(): void }
export function EscMenu({ room, game, code, players, me, playing, onLeave }: Props) {
  const [open, setOpen] = useState(false), [tab, setTab] = useState(0), [rules, setRules] = useState<HTMLButtonElement>();
  const from = useRef(0), card = useRef<HTMLElement>(null), back = useRef<Element | null>(null);
  const go = (i: number) => { from.current = i > tab ? 1 : -1; setTab(i); };
  const show = () => { back.current = document.activeElement; setRules(rulesButton()); setOpen(true); };
  const close = () => {
    setOpen(false);
    const b = back.current;
    if (b instanceof HTMLIFrameElement) b.contentWindow?.focus();
    else if (b instanceof HTMLElement && b.isConnected) b.focus({ preventScroll: true });
  };
  useEffect(() => { if (!game) setOpen(false); }, [game]);
  useEffect(() => { if (open) card.current?.focus({ preventScroll: true }); }, [open]);

  const now = useRef({ game, open, tab, show, close, go });
  now.current = { game, open, tab, show, close, go };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const n = now.current;
      if (n.open) {
        // the game behind hears nothing meanwhile
        e.stopImmediatePropagation();
        const at = (e.target as HTMLElement).tagName;
        if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) n.close(); }
        else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && at !== 'INPUT') { e.preventDefault(); n.go((n.tab + (e.key === 'ArrowDown' ? 1 : 3)) % 4); }
        else if (e.key === 'Tab' && card.current) {
          const stops = [...card.current.querySelectorAll<HTMLElement>('button,input')], i = stops.indexOf(document.activeElement as HTMLElement);
          e.preventDefault();
          stops[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + stops.length) % stops.length]?.focus();
        }
        return;
      }
      if (e.key !== 'Escape' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (taken()) return closeRules();
      const before = panels();
      // whoever used it says so with preventDefault or by stopping it
      setTimeout(() => {
        if (e.defaultPrevented || e.cancelBubble || now.current.open || panels() < before) return;
        if (now.current.game) now.current.show();
        else if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      });
    };
    // by document: a frame that loads anew forgets its listeners
    const heard = new WeakSet<Document>();
    const inFrame = () => {
      const f = document.activeElement, w = f instanceof HTMLIFrameElement ? f.contentWindow : null;
      try { if (w?.document && !heard.has(w.document)) { heard.add(w.document); w.addEventListener('keydown', key, true); } } catch { /* not ours */ }
    };
    // in full screen the browser would keep Esc for itself (Chrome and Edge let us have it; holding it still leaves)
    const lock = () => {
      const k = (navigator as Navigator & { keyboard?: { lock?(keys: string[]): Promise<void>; unlock?(): void } }).keyboard;
      if (document.fullscreenElement) void k?.lock?.(['Escape']).catch(() => undefined);
      else k?.unlock?.();
    };
    // a frame takes the keyboard: that is when the window loses it
    const blur = () => setTimeout(inFrame);
    addEventListener('keydown', key, true);
    addEventListener('blur', blur);
    document.addEventListener('fullscreenchange', lock);
    inFrame();
    return () => { removeEventListener('keydown', key, true); removeEventListener('blur', blur); document.removeEventListener('fullscreenchange', lock); };
  }, []);

  if (!game) return null;
  const look = LOOK[game] ?? PLAIN, page = TABS[tab]!;
  return (
    <div className="esc" data-open={open} inert={!open} style={{ '--c': look.c, '--ink': look.ink, '--bg': look.bg } as CSSProperties} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      {/* a dialog only while it is open: the games ask for one before they take a key */}
      <section className="karte" role={open ? 'dialog' : undefined} aria-label="Menü" tabIndex={-1} ref={card}>
        <nav style={{ '--at': tab } as CSSProperties}>
          <header><h1>Menü</h1><small>{ALL_GAMES.find((g) => g.id === game)?.name}</small></header>
          <div className="reiter"><i className="zeiger" />{TABS.map(([n, t], i) => <button key={n} className="punkt" aria-pressed={i === tab} onClick={() => go(i)}><Ico n={n} />{t}</button>)}</div>
          <div className="unten">
            {rules && <button className="punkt" onClick={() => { close(); setTimeout(() => rules.click(), 120); }}><Ico n="buch" />Regeln</button>}
            <Leave key={String(open)} go={() => { setOpen(false); onLeave(); }} />
          </div>
        </nav>
        <div className="inhalt">
          <h2>{page[1]}</h2>
          <div className="seite" key={tab} style={{ '--from': from.current } as CSSProperties}>
            {page[0] === 'ton' ? <Sound ambient={look.ambient} /> : page[0] === 'bild' ? <Picture /> : page[0] === 'tasten' ? <Keys rows={look.keys} /> : <Room room={room} code={code} players={players} me={me} close={close} />}
          </div>
          <footer>{playing ? <span><i />Die Partie läuft weiter</span> : <span />}<button className="knopf" onClick={close}><span><Ico n="play" />{playing ? 'Weiterspielen' : 'Zurück'}</span></button></footer>
        </div>
      </section>
    </div>
  );
}
