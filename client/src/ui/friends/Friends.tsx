// The friends' windows: the list at the right, the small card after a right-click, and the stage, a player's page
// with their favourite game as its backdrop. Loaded when the first of them opens.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GameId } from '@tabletop/shared';
import { answerFriend, askFriend, inviteFriend, loadCard, refreshFriends, useFriends, type Asked, type Face, type Friend, type PlayerCard } from '../../net/friends';
import { ALL_GAMES } from '../home/games';
import { Avatar, AVATARS, PROFILE_COLORS } from '../profile/avatars';
import { titleName } from '../profile/titles';
import { show, useView, type Who } from './view';
import './friends.css';

const ICON = {
  zurueck: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', ok: 'M5 12.500l4.500 4.500L19 7.500', rein: 'M10 5h8v14h-8M4 12h10M10.500 8.500 14 12l-3.500 3.500', brief: 'M4 6h16v12H4zM4.500 7l7.500 6 7.500-6', x: 'M6 6l12 12M18 6 6 18', kopie: 'M9 9h10v10H9zM5 15V5h10',
};
const Ico = ({ n }: { n: keyof typeof ICON }) => <svg viewBox="0 0 24 24" aria-hidden><path d={ICON[n]} /></svg>;
export const gameOf = (id: GameId) => ALL_GAMES.find((g) => g.id === id);
export function FaceRing({ of, className = '' }: { of: Partial<Face>; className?: string }) {
  const hex = (PROFILE_COLORS[of.color ?? 0] ?? PROFILE_COLORS[0]!).hex, a = AVATARS[of.avatar ?? -1];
  return (
    <span className={`fr-face ${className}`} style={{ '--me': hex } as CSSProperties}>
      {a ? <Avatar index={of.avatar!} className={a.round ? 'size-full !rounded-none' : 'size-[78%]'} /> : <b>{of.name?.[0]?.toUpperCase()}</b>}
    </span>
  );
}

/** a native dialog that is open as long as it is there; Esc and a click beside it close it */
function Window({ className, label, close, children, style }: { className: string; label: string; close(): void; children: ReactNode; style?: CSSProperties }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    box.current?.showModal();
    // not the first button: it would stand there ringed
    box.current?.focus();
  }, []);
  return (
    <dialog ref={box} tabIndex={-1} className={`fr ${className}`} aria-label={label} style={style} onClose={close} onPointerDown={(e) => e.target === e.currentTarget && close()} onContextMenu={(e) => e.preventDefault()}>
      {children}
    </dialog>
  );
}

const SAID: Record<Asked, string> = {
  asked: 'Anfrage ist raus', friends: 'Ihr seid jetzt Freunde', unknown: 'Diesen Code gibt es nicht', self: 'Das ist dein eigener Code', full: 'Zu viele offene Anfragen', failed: 'Hat nicht geklappt, versuch es noch mal',
};

/** the one button between two players: add, accept, asked, friends (ends after a second click) */
function Bond({ card, reload, big }: { card: PlayerCard | null; reload(): void; big?: boolean }) {
  const [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  if (!card || card.state === 'me') return null;
  const run = (what: () => Promise<unknown>) => async () => {
    setBusy(true);
    await what();
    setSure(false);
    reload();
    setBusy(false);
  };
  if (card.state === 'out') return <button type="button" className="fr-btn" disabled><Ico n="ok" />Angefragt</button>;
  if (card.state === 'friend') {
    if (!big) return null;
    return sure
      ? <button type="button" className="fr-btn" data-weg disabled={busy} onClick={run(() => answerFriend(card.link!, false))}>Freundschaft beenden?</button>
      : <button type="button" className="fr-btn" onClick={() => setSure(true)}><Ico n="ok" />Befreundet</button>;
  }
  return card.state === 'in'
    ? <button type="button" className="fr-btn" data-gold disabled={busy} onClick={run(() => answerFriend(card.link!, true))}><Ico n="ok" />Anfrage annehmen</button>
    : <button type="button" className="fr-btn" data-gold disabled={busy} onClick={run(() => askFriend({ id: card.id }))}><Ico n="plus" />Freund hinzufügen</button>;
}

/** the card of a player, read anew whenever the friends change */
function usePlayer(id: string | null) {
  const [card, setCard] = useState<PlayerCard | null>(null), [n, again] = useState(0);
  const { list } = useFriends();
  useEffect(() => {
    if (!id) return;
    let here = true;
    void loadCard(id).then((c) => here && c && setCard(c));
    return () => void (here = false);
  }, [id, n, list]);
  return [card, () => again((x) => x + 1)] as const;
}

// ---- after a right-click ----
function Card({ who, x, y }: { who: Who; x: number; y: number }) {
  const [card, reload] = usePlayer(who.id);
  const close = () => show({ card: null });
  const p = { ...who, ...card }, title = titleName(card?.title ?? 0);
  return (
    <Window className="fr-karte" label={p.name} close={close} style={{ '--x': `${x}px`, '--y': `${y}px` } as CSSProperties}>
      <section>
        <header><FaceRing of={p} /><div><h3>{p.name}</h3>{title && <p>{title}</p>}{!who.id && <small>Spielt ohne Konto</small>}</div></header>
        {who.id && (
          <>
            <dl>
              <div><dt>Siege</dt><dd>{card?.won ?? '–'}</dd></div>
              <div><dt>Partien</dt><dd>{card?.played ?? '–'}</dd></div>
              {card?.state !== 'me' && <div><dt>gegen dich</dt><dd>{card ? `${card.duel.you} : ${card.duel.me}` : '–'}</dd></div>}
            </dl>
            <Bond card={card} reload={reload} />
            <button type="button" className="fr-btn" onClick={() => show({ card: null, stage: p })}>Profil ansehen</button>
          </>
        )}
      </section>
    </Window>
  );
}

// ---- the stage ----
const Num = ({ v, t }: { v: ReactNode; t: string }) => <div className="fr-num"><b>{v}</b><small>{t}</small></div>;
function Stage({ who }: { who: Who }) {
  const [card, reload] = usePlayer(who.id), [picked, pick] = useState<GameId | null>(null);
  const close = () => show({ stage: null });
  const games = (card?.games ?? []).flatMap((g) => { const of = gameOf(g.game); return of ? [{ ...g, of }] : []; });
  const on = games.find((g) => g.game === picked) ?? games[0], look = on?.of ?? ALL_GAMES[0]!;
  const p = { ...who, ...card }, title = titleName(card?.title ?? 0), d = card?.duel;
  return (
    <Window className="fr-buehne" label={`Profil von ${p.name}`} close={close} style={{ '--c': look.color } as CSSProperties}>
      {/* the small picture stands in until the big one is there */}
      <img key={look.id} className="bild" src={look.img} alt="" decoding="async" style={{ objectPosition: look.focus, background: `url(${look.thumb}) ${look.focus ?? 'center'} / cover` }} />
      <div className="schatten" />
      <header><button type="button" className="fr-btn" onClick={close}><Ico n="zurueck" />Zurück</button><Bond big card={card} reload={reload} /></header>
      <div className="unten">
        <section className="wer">
          <FaceRing of={p} />
          <div>{title && <p>{title}</p>}<h1>{p.name}</h1>{games[0] && <small>Lieblingsspiel: {games[0].of.name}</small>}</div>
        </section>
        <section className="zahlen">
          <Num v={card?.played ?? '–'} t="Partien" /><Num v={card?.won ?? '–'} t="Siege" />
          <Num v={card ? `${card.played ? Math.round((card.won / card.played) * 100) : 0} %` : '–'} t="gewonnen" /><Num v={card?.streak ?? '–'} t="Siege in Folge" />
          {d && d.played > 0 && (
            <div className="duell"><div><b>Du {d.me}</b><span>{d.played} {d.played === 1 ? 'Partie' : 'Partien'} zusammen</span><b>{d.you} {p.name}</b></div><i style={{ '--a': `${d.me + d.you ? (d.me / (d.me + d.you)) * 100 : 50}%` } as CSSProperties} /></div>
          )}
        </section>
        {card && (games.length ? (
          <ul>{games.map((g) => (
            <li key={g.game}><button type="button" aria-pressed={g === on} onClick={() => pick(g.game)}><img src={g.of.thumb} alt="" style={{ objectPosition: g.of.focus }} /><span><b>{g.of.name}</b>{g.won} {g.won === 1 ? 'Sieg' : 'Siege'}, {g.played} {g.played === 1 ? 'Partie' : 'Partien'}</span></button></li>
          ))}</ul>
        ) : <p className="leer">Noch keine Partie zu Ende gespielt.</p>)}
      </div>
    </Window>
  );
}

// ---- the list ----
function Row({ f, room, onJoin }: { f: Friend; room: Here | null; onJoin(code: string): void }) {
  const [state, set] = useState<'' | 'busy' | 'sent'>('');
  useEffect(() => {
    if (state !== 'sent') return;
    const t = setTimeout(() => set(''), 10_000);
    return () => clearTimeout(t);
  }, [state]);
  const answer = (yes: boolean) => { set('busy'); void answerFriend(f.link, yes).then(() => set('')); };
  const invite = () => { set('busy'); void inviteFriend(f.id!, room!.code, room!.game).then((ok) => set(ok === null ? '' : 'sent')); };
  const game = f.room && gameOf(f.room.game)?.name, here = !!room && f.room?.code === room.code;
  const text = f.state === 'in' ? 'möchte dein Freund sein' : f.state === 'out' ? 'Anfrage ist raus' : here ? 'Sitzt bei dir am Tisch' : game ? `In der Lobby von ${game}` : titleName(f.title);
  const face = <><FaceRing of={f} /><span><b>{f.name}</b>{text && <small>{text}</small>}</span></>;
  return (
    <li>
      {f.id ? <button type="button" className="wer" title="Profil ansehen" onClick={() => show({ stage: { ...f, id: f.id } })}>{face}</button> : <span className="wer">{face}</span>}
      {f.state === 'in' && <><button type="button" className="fr-btn" data-gold disabled={!!state} onClick={() => answer(true)}>Annehmen</button><button type="button" className="fr-rund" aria-label="Ablehnen" disabled={!!state} onClick={() => answer(false)}><Ico n="x" /></button></>}
      {f.state === 'out' && <button type="button" className="fr-rund" aria-label="Anfrage zurückziehen" disabled={!!state} onClick={() => answer(false)}><Ico n="x" /></button>}
      {f.state === 'friend' && !here && f.room && <button type="button" className="fr-btn" data-gold onClick={() => onJoin(f.room!.code)}><Ico n="rein" />Beitreten</button>}
      {f.state === 'friend' && !here && !f.room && room && <button type="button" className="fr-btn" data-gold={state !== 'sent' || undefined} disabled={!!state} onClick={invite}><Ico n={state === 'sent' ? 'ok' : 'brief'} />{state === 'sent' ? 'Eingeladen' : 'Einladen'}</button>}
    </li>
  );
}

function Panel({ room, onJoin }: { room: Here | null; onJoin(code: string): void }) {
  const { code, list } = useFriends();
  const [typed, type] = useState(''), [said, say] = useState<Asked | null>(null), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  // a lobby somebody left without a word is forgotten by the database after a while
  useEffect(() => {
    void refreshFriends();
    const t = setInterval(() => void refreshFriends(), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);
  const close = () => show({ panel: false });
  const ask = async () => {
    if (!typed.trim() || busy) return;
    setBusy(true);
    const r = await askFriend({ code: typed });
    say(r);
    if (r === 'asked' || r === 'friends') type('');
    setBusy(false);
  };
  const part = (name: string, of: Friend[]) => of.length > 0 && <><h4>{name}</h4><ul>{of.map((f) => <Row key={f.link} f={f} room={room} onJoin={(c) => { close(); onJoin(c); }} />)}</ul></>;
  const friends = list.filter((f) => f.state === 'friend').sort((a, b) => +!!b.room - +!!a.room);
  return (
    <Window className="fr-liste" label="Freunde" close={close}>
      <section>
        <header><h2>Freunde</h2><button type="button" className="fr-rund" aria-label="Schließen" onClick={close}><Ico n="x" /></button></header>
        <div className="mitte">
          {part('Anfragen', list.filter((f) => f.state === 'in'))}
          {part('Deine Freunde', friends)}
          {part('Gesendet', list.filter((f) => f.state === 'out'))}
          {!list.length && <p>Noch niemand da. Schick jemandem deinen Code, oder klick im Spiel mit rechts auf einen Namen.</p>}
        </div>
        <footer>
          <div><small>Dein Freundescode</small><b>{code}</b></div>
          <button type="button" className="fr-btn" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true), () => undefined)}><Ico n={copied ? 'ok' : 'kopie'} />{copied ? 'Kopiert' : 'Kopieren'}</button>
          <form onSubmit={(e) => { e.preventDefault(); void ask(); }}>
            <input value={typed} onChange={(e) => { type(e.target.value.toUpperCase()); say(null); }} placeholder="Code eingeben" aria-label="Freundescode eingeben" maxLength={14} spellCheck={false} autoComplete="off" />
            <button type="submit" className="fr-rund" aria-label="Anfrage senden" disabled={busy || !typed.trim()}><Ico n="plus" /></button>
          </form>
          <p role="status">{said && SAID[said]}</p>
        </footer>
      </section>
    </Window>
  );
}

export interface Here { code: string; game: GameId }
export default function FriendWindows({ room, onJoin }: { room: Here | null; onJoin(code: string): void }) {
  const { panel, card, stage } = useView();
  return (
    <>
      {panel && <Panel room={room} onJoin={onJoin} />}
      {card && <Card key={`${card.x} ${card.y}`} {...card} />}
      {stage && <Stage key={stage.id} who={stage} />}
    </>
  );
}
