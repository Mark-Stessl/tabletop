import dance from './Scheunentanz.mp3?inline';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { crocodoc as rules, type CrSeat } from '@tabletop/shared';
import { stage, type Board, type Move } from './stage';
import { useNestSound } from './sound';
import { roomLink } from '../../net/session';

interface Props {
  seats: CrSeat[];
  game: rules.View | null;
  events: rules.GameEvent[];
  code?: string;
  myId: string | null;
  host: boolean;
  add: () => void;
  remove: (id: string) => void;
  start: () => void;
  leave: () => void;
  send: (action: rules.Action) => void;
  human?: () => void;
}
const panel =
  'rounded-2xl border border-solid border-[#d99a55] bg-[#20192efa] shadow-[inset_0_0_0_3px_#100e21,0_5px_15px_#12081477]';
const btn =
  'cursor-pointer rounded-xl border-0 shadow-[inset_0_-3px_0_#c78c53] transition-transform active:translate-y-0.5 bg-[#fff2cb] px-4 py-3 font-bold text-[#612318] hover:bg-white disabled:cursor-default disabled:opacity-50';
const primary = btn + ' !bg-[#ffbf39] sm:!px-7 hover:!bg-[#ffd266] shadow-[0_4px_0_#a54b1a]';
const sides = ['Vorne', 'Rechts', 'Hinten', 'Links'];
const quips = [
  'Was guckst du?',
  'Ganz ruhig …',
  'Nur ein Flattern!',
  'Hicks!',
  'Ein Ei! Falscher Alarm.',
  'Puh, Glück gehabt!',
];
export default function Game({
  seats,
  game,
  events,
  code,
  myId,
  host,
  add,
  remove,
  start,
  leave,
  send,
  human,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [spin, turn] = useState(0),
    [side, setSide] = useState(0),
    [help, explain] = useState(false);
  const [move, setMove] = useState<Move | null>(null),
    [pending, wait] = useState(false);

  const [copied, copy] = useState(false);
  const before = useRef(game),
    [view, show] = useState(game);
  const cur = view?.players[view.current];
  const ended = view?.phase === 'gameOver';
  const sound = useNestSound(move, !!view && !ended);

  const [awardTime, setAwardTime] = useState(0);
  useLayoutEffect(() => {
    if (ended) setAwardTime(performance.now());
    else setAwardTime(0);
  }, [ended]);
  const music = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!ended || !awardTime) return;
    const track = new Audio(dance);
    music.current = track;
    track.volume = 0.65;
    track.muted = sound.muted;
    void track.play().catch(() => {});
    return () => {
      track.pause();
      music.current = null;
    };
  }, [ended, awardTime]);
  useEffect(() => {
    if (music.current) music.current.muted = sound.muted;
  }, [sound.muted]);
  const active = !!view && !ended && !pending && !move && myId === cur?.id && !help;
  function pick(slot: number) {
    if (!active || !view || view.used[slot]) return;
    wait(true);
    send({ type: 'press', tooth: slot, seq: view.seq });
  }
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => wait(false), 4200);
    return () => clearTimeout(id);
  }, [pending]);
  const sortedNames = view
    ? [...view.players].sort((a, b) => (b.outRank ?? 99) - (a.outRank ?? 99)).map((p) => p.name)
    : [];
  const laid = useRef(0);
  const board = useRef<Board>({ pegs: [], move: null, enabled: false, spin: 0, pick, side: setSide });
  useLayoutEffect(() => {
    board.current = {
      pegs: view?.pegs ?? ['#28a3b2', null, null, null, null, '#ffa710', ...Array(13).fill(null), '#e74323'],
      move,
      eggs: laid.current,
      onNudge: view && !help ? sound.nudge : undefined,
      enabled: active,
      awards: ended && awardTime ? { names: sortedNames, at: awardTime } : undefined,
      spin,
      pick,
      side: setSide,
    };
  });
  useEffect(() => stage(el.current!, () => board.current), []);
  const timer = useRef<number>(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    const prev = before.current;
    before.current = game;
    if (game?.seq === prev?.seq && prev?.phase === game?.phase) return;
    wait(false);
    clearTimeout(timer.current);
    const ev = events.find((e) => e.type === 'pressed');
    if (!game || !prev || !ev || game.seq !== prev.seq + 1) {
      laid.current = 0;
      setMove(null);
      show(game);
      return;
    }
    const actor = prev.players[prev.current];
    show(prev);
    const gag = Math.floor(Math.random() * 6);
    setMove({
      slot: ev.tooth,
      launch: ev.bite,
      name: actor.name,
      color: actor.color,
      at: performance.now(),
      gag,
    });
    timer.current = window.setTimeout(() => {
      if (prev.round !== game.round) laid.current = 0;
      else if (!ev.bite && gag === 4) laid.current++;
      show(game);
      setMove(null);
    }, rules.eggDuration(ev.bite));
  }, [game, events]);
  const winner = view?.players.find((p) => p.id === view.winner);
  function rotate(d: number) {
    turn((s) => {
      let n = side + d;
      while (n <= s) n += 4;
      return n;
    });
  }
  return (
    <div
      onPointerDownCapture={sound.unlock}
      onKeyDownCapture={sound.unlock}
      className="fixed inset-0 isolate overflow-hidden bg-[#100d20] font-sans text-[#fff1ce] select-none"
      style={{ fontFamily: 'system-ui,sans-serif', lineHeight: 1.25 }}
    >
      <div ref={el} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/25 to-transparent" />
      <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2 sm:top-5 sm:inset-x-5">
        <div className="flex items-center gap-3">
          {(view || code) && (
            <button className={btn} aria-label="Verlassen" onClick={leave}>
              ←
            </button>
          )}
          <div>
            <div
              className="font-serif text-2xl font-black tracking-tight text-[#ffda74] sm:text-4xl"
              style={{ textShadow: '0 2px #a94c1e,0 4px #451b1a,0 6px 12px #0f091a' }}
            >
              EI ALARM
            </div>
            <div className="text-xs font-bold text-amber-100 tracking-wide">
              {view
                ? 'Runde ' + view.round + ' · ' + rules.teethUp(view).length + ' frei'
                : code
                  ? 'Raum ' + code
                  : 'Mondschein-Scheune'}
            </div>
          </div>
        </div>
        <div className="flex gap-1 max-sm:[&>button]:px-2">
          {code && !view && (
            <button
              className={btn}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(roomLink(code));
                  copy(true);
                } catch {
                  prompt('Einladung', roomLink(code));
                }
              }}
            >
              {copied ? 'Kopiert' : 'Einladen'}
            </button>
          )}
          <button className={btn} aria-label="Ton" aria-pressed={!sound.muted} onClick={sound.toggle}>
            {sound.muted ? 'Ton aus' : 'Ton an'}
          </button>
          <button className={btn} onClick={() => explain(true)} aria-label="Regeln">
            ?
          </button>
        </div>
      </div>
      <div className="absolute top-20 left-3 right-3 flex flex-wrap gap-1 sm:left-5 sm:right-auto sm:top-24 sm:flex-col sm:gap-2">
        {!ended &&
          seats.map((s) => {
            const player = view?.players.find((p) => p.id === s.id);
            return (
              <div
                key={s.id}
                className={
                  panel +
                  ' flex items-center gap-2 px-3 py-2 text-xs font-bold sm:text-sm ' +
                  (player?.out ? 'opacity-55 line-through ' : '') +
                  (cur?.id === s.id && !ended ? 'ring-2 ring-amber-300' : '')
                }
              >
                <span
                  className="inline-block h-5 w-4 rounded-[52%_52%_48%_48%/62%_62%_38%_38%] shadow-[inset_-2px_-3px_3px_#15122c55,inset_2px_2px_2px_#ffffff77]"
                  style={{ background: s.color }}
                />
                <span className="max-w-28 truncate">{s.name}</span>
                {s.isBot && (
                  <small className="rounded border border-solid border-[#ffcf7e66] px-1 text-[9px] tracking-wide text-amber-200">
                    BOT
                  </small>
                )}
                {!view && host && s.id !== myId && (
                  <button
                    className="cursor-pointer border-0 bg-transparent text-lg text-white"
                    aria-label={s.name + ' entfernen'}
                    onClick={() => remove(s.id)}
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
      </div>
      <div className="absolute bottom-4 inset-x-2 flex flex-col items-center gap-2 sm:bottom-6 [@media(max-height:650px)_and_(min-width:720px)]:left-auto [@media(max-height:650px)_and_(min-width:720px)]:origin-bottom-right [@media(max-height:650px)_and_(min-width:720px)]:scale-75">
        {!view ? (
          <div className={panel + ' flex flex-wrap items-center justify-center gap-2 p-3'}>
            {host ? (
              <>
                {human && (
                  <button className={btn} disabled={seats.length >= 6} onClick={human}>
                    + Person
                  </button>
                )}
                <button className={btn} disabled={seats.length >= 6} onClick={add}>
                  + Bot
                </button>
                <button className={primary} disabled={seats.length < 2} onClick={start}>
                  Spiel starten
                </button>
              </>
            ) : (
              <span>Warte auf den Gastgeber …</span>
            )}
          </div>
        ) : (
          !ended && (
            <>
              <div className={panel + ' px-4 py-2 text-center font-bold'} aria-live="polite">
                {move
                  ? move.launch
                    ? 'Ei Alarm! ' + move.name + ' fliegt raus!'
                    : quips[move.gag]
                  : pending
                    ? 'Mais unterwegs …'
                    : active
                      ? (code ? 'Du bist dran' : cur?.name + ' ist dran') + ' · Steckplatz wählen'
                      : cur?.name + ' ist am Zug'}
              </div>
              <div className={panel + ' flex items-center gap-3 p-2'}>
                <button
                  disabled={!!move}
                  aria-label="Nach links drehen"
                  className={btn}
                  onClick={() => rotate(-1)}
                >
                  ↶
                </button>
                <div className="grid grid-cols-3 gap-1">
                  {Array.from({ length: 6 }, (_, j) => {
                    const id = side * 6 + j,
                      c = view.pegs?.[id];
                    return (
                      <button
                        key={id}
                        className="h-8 w-12 cursor-pointer rounded-lg border border-solid border-[#ffa644] bg-[#302447] font-bold text-[#ffdb92] hover:bg-[#704365] disabled:cursor-default sm:w-16"
                        style={c ? { background: c, color: '#241917' } : {}}
                        aria-label={sides[side] + ' Steckplatz ' + (j + 1)}
                        disabled={!active || !!c}
                        onClick={() => pick(id)}
                      >
                        {c ? '◆' : j + 1}
                      </button>
                    );
                  })}
                </div>
                <button
                  disabled={!!move}
                  aria-label="Nach rechts drehen"
                  className={btn}
                  onClick={() => rotate(1)}
                >
                  ↷
                </button>
              </div>
            </>
          )
        )}
      </div>
      {ended && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center">
          <div
            className={panel + ' flex flex-wrap items-center justify-center gap-2 p-2 text-center max-sm:max-w-sm'}
          >
            <div className="mx-2 font-serif text-lg font-bold text-amber-300">{winner?.name} gewinnt!</div>
            {host && (
              <button className={primary} onClick={start}>
                Revanche
              </button>
            )}{' '}
            <button className={btn} onClick={leave}>
              Zurück
            </button>
          </div>
        </div>
      )}
      {help && (
        <div className="absolute inset-0 grid place-items-center bg-black/50 p-5">
          <div className={panel + ' max-w-sm p-6 text-center'}>
            <b className="font-serif text-2xl">Bloß nicht Hildegard!</b>
            <p>
              Drehe die Kiste mit der Maus oder dem Finger. Wähle einen freien Schlitz direkt am Modell oder über
              die sechs Tasten der sichtbaren Seite.
            </p>
            <p>
              Einer der 24 Plätze löst den Schleudersitz aus. Wer ihn erwischt, scheidet aus. In jeder neuen Runde
              sind alle Plätze frei und der Auslöser wird neu bestimmt. Wer zuletzt übrig bleibt, gewinnt.
            </p>
            <button className={primary} onClick={() => explain(false)}>
              Verstanden
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
