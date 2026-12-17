import { CoinLine } from '../MatchCoins';
import { Mark } from './Emblems';
import { motion } from 'motion/react';
import { XIcon } from '../common';
import { FbConfetti } from '../farbblitz/FbConfetti';
import { BTN, CLOSE, Coin, COLORS, PRIMARY, LABEL, Laurel, PANEL, SERIF } from './marble';
import { pecunia as P } from '@tabletop/shared';
import { portrait, guestName } from '../../scene/pecunia/guests';
import { Art } from './Actions';

import { useEffect, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { Bust } from './PnLobby';
import { printGuest } from '../../scene/pecunia/printGuest';
const prints = new Map<string, HTMLCanvasElement>();
let atlas: Promise<HTMLImageElement> | undefined;
const loadAtlas = () =>
  (atlas ??= new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.src = portrait();
  }));
const printKey = (g: P.Guest) => [g.id, g.group, g.time, g.fee].join(':');
function print(guest: P.Guest, img: HTMLImageElement) {
  let canvas = prints.get(printKey(guest));
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 640;
    const c = canvas.getContext('2d')!;
    c.setTransform(2, 0, 0, 2, 0, 0);
    printGuest(c, guest, img);
    prints.set(printKey(guest), canvas);
  }
  return canvas;
}
/** draws the cards ahead of time, one after another, so opening a list never stutters */
export function prewarm(guests: P.Guest[]) {
  const missing = guests.filter((g) => !prints.has(printKey(g)));
  let stop = false;
  loadAtlas().then(function next(img) {
    const guest = missing.pop();
    if (!guest || stop) return;
    print(guest, img);
    setTimeout(() => next(img), 40);
  });
  return () => {
    stop = true;
  };
}
export function PrintedGuest({ guest, className = '' }: { guest: P.Guest; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false;
    const draw = (img: HTMLImageElement) => {
      if (gone) return;
      const c = ref.current!.getContext('2d')!;
      c.clearRect(0, 0, 480, 640);
      c.drawImage(print(guest, img), 0, 0);
    };
    loadAtlas().then(draw);
    return () => {
      gone = true;
    };
  }, [guest.id, guest.time, guest.fee, guest.group]);
  return (
    <canvas
      className={`block aspect-[3/4] h-auto w-full max-w-[240px] rounded-[10px] [box-shadow:0_12px_24px_-10px_rgba(0,0,0,0.6)] ${className}`}
      ref={ref}
      width={480}
      height={640}
      role="img"
      aria-label={
        guest.group + ' ' + guestName(guest) + ', ' + guest.time + ' Runden, ' + guest.fee + ' Sesterzen'
      }
    />
  );
}
export type Detail = P.Guest | P.Trick;
export function DetailView({ value, close }: { value: Detail; close: () => void }) {
  const guest = typeof value === 'string' ? null : value;
  const title = guest ? guest.group : typeof value === 'string' ? P.tricks[value][0] : '';
  return (
    <motion.aside
      key={guest ? guest.id : String(value)}
      data-pn="examine"
      className={`absolute z-[16] right-[calc(var(--safe-r)+22px)] top-1/2 flex w-[290px] max-h-[calc(100dvh-110px)] flex-col text-center [perspective:900px] max-[820px]:right-[10px] max-[820px]:w-[206px] [@media(max-height:540px)]:max-h-[calc(100dvh-16px)] [@media(max-height:540px)]:w-[190px] ${PANEL}`}
      role="region"
      aria-label="Kartendetails"
      initial={{ opacity: 0, x: 70, y: '-50%', rotate: 3 }}
      animate={{ opacity: 1, x: 0, y: '-50%', rotate: 0 }}
      transition={{ type: 'spring', duration: 0.55, bounce: 0.25 }}
    >
      <button className={`absolute right-[7px] top-[7px] z-[2] size-[28px] [&>svg]:size-[12px] ${CLOSE}`} aria-label="Detail schließen" onClick={close}>
        <XIcon />
      </button>
      {/* red banner with the name */}
      <header className="flex-none rounded-t-[9px] px-[14px] pt-[12px] pb-[10px] [background:linear-gradient(180deg,#a83a26,#751f12)] [box-shadow:inset_0_-3px_0_#f2be76]">
        <small className="block [font:800_10px/1_var(--font-sans)] [letter-spacing:0.24em] uppercase [color:#f2be76]">
          {guest ? 'Gast' : typeof value === 'string' ? 'Aktion · ' + P.tricks[value][2] + '× im Spiel' : ''}
        </small>
        <div className="mt-[6px] flex items-center justify-center gap-[6px] px-[18px]">
          <Laurel className="w-[26px] [scale:-1_1] ![color:#f2be76]" />
          <h2 className={`![margin:0] !text-[20px] !leading-[1.15] max-[820px]:!text-[15px] ${SERIF} uppercase [letter-spacing:0.08em] [color:#ffefc9]`}>
            {title}
          </h2>
          <Laurel className="w-[26px] ![color:#f2be76]" />
        </div>
      </header>
      <div className="grid min-h-0 justify-items-center gap-[12px] overflow-y-auto p-[14px] [scrollbar-width:thin] max-[820px]:gap-[8px] max-[820px]:p-[9px]">
        <motion.div
          className="grid w-full justify-items-center rounded-[10px] p-[10px] [background:radial-gradient(circle_at_50%_40%,#fbeccb,#dcb884)] [box-shadow:inset_0_0_0_1px_#8c2a1b,inset_0_0_0_4px_#f2be76]"
          initial={{ rotateY: -70 }}
          animate={{ rotateY: 0 }}
          transition={{ type: 'spring', duration: 0.8, bounce: 0.3 }}
          whileHover={{ scale: 1.03 }}
        >
          {guest ? (
            <PrintedGuest guest={guest} className="max-w-[190px] max-[820px]:max-w-[120px] [@media(max-height:540px)]:max-w-[86px]" />
          ) : (
            typeof value === 'string' && <Art kind={value} className="w-[180px] max-[820px]:w-[110px] [@media(max-height:540px)]:w-[86px]" />
          )}
        </motion.div>
        {guest && (
          <div className="grid w-full grid-cols-2 gap-[10px]">
            <div className="grid justify-items-center gap-[5px] rounded-[10px] p-[8px_4px] [background:#f0d6a4] [box-shadow:inset_0_0_0_1px_#c99a63]">
              <small className={LABEL}>Runden</small>
              <b className="flex w-full items-center justify-center gap-[5px] text-[20px]">
                <Mark name="time" /> {guest.left} / {guest.time}
              </b>
              {/* one red stone per round still to sit */}
              <span className="flex w-full flex-wrap justify-center gap-[3px]" aria-hidden>
                {Array.from({ length: guest.time }, (_, i) => (
                  <i key={i} className="size-[8px] rounded-full [box-shadow:inset_0_0_0_1px_#8c2a1b] data-[on]:[background:#8c2a1b]" data-on={i < guest.left || undefined} />
                ))}
              </span>
            </div>
            <div className="grid content-start justify-items-center gap-[5px] rounded-[10px] p-[8px_4px] [background:#f0d6a4] [box-shadow:inset_0_0_0_1px_#c99a63]">
              <small className={LABEL}>Zahlt</small>
              <b className="flex w-full items-center justify-center gap-[6px] text-[20px]">
                <Coin className="size-[22px]" />
                {guest.fee} HS
              </b>
            </div>
          </div>
        )}
        {guest ? (
          <div className="grid w-full gap-[7px] rounded-[10px] p-[9px_8px] [background:#fbeccb] [box-shadow:inset_0_0_0_1px_#c99a63]">
            <small className={LABEL}>Darf neben</small>
            <div className="grid grid-cols-4 gap-[3px]">
              {P.groups.map((other, i) => {
                const no = (guest.group === 'Senator' && other === 'Sklave') || (guest.group === 'Sklave' && other === 'Senator');
                return (
                  <motion.span
                    key={other}
                    className="grid justify-items-center gap-[4px] data-[no]:opacity-55"
                    data-no={no || undefined}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.25 + i * 0.07, type: 'spring', duration: 0.45, bounce: 0.45 }}
                  >
                    <i
                      className="grid size-[30px] place-items-center rounded-full not-italic [color:#fff] [font:900_16px/1_var(--font-sans)] [border:2px_solid_#f2be76]"
                      style={{ background: ['#80211d', '#175452', '#77401f', '#57315e'][i] }}
                    >
                      {no ? '✕' : '✓'}
                    </i>
                    <span className="[font:700_10.5px/1_var(--font-sans)]">{other}</span>
                  </motion.span>
                );
              })}
            </div>
            {guest.group === 'Römerin' && (
              <b className="rounded-[7px] p-[5px] text-[11.5px] [background:#57315e] [color:#ffefc9]">Zu zweit auf einem Platz</b>
            )}
          </div>
        ) : (
          <p className="![margin:0] w-full rounded-[8px] p-[9px_10px] text-[13px] leading-[1.45] [background:#fbeccb] [border-left:3px_solid_#8c2a1b] max-[820px]:text-[11px]">
            {typeof value === 'string' && P.tricks[value][1]}
          </p>
        )}
      </div>
    </motion.aside>
  );
}

/** coins count up once the row has arrived */
function Count({ to, after }: { to: number; after: number }) {
  const [value, set] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => set(to), after * 1000);
    return () => clearTimeout(t);
  }, [to]);
  return <NumberFlow value={value} />;
}
const MEDALS = ['#f6c945', '#cfd4da', '#d08a4e'];

export function Victory({
  game,
  host,
  restart,
  leave,
}: {
  game: P.View;
  host: boolean;
  restart: () => void;
  leave: () => void;
}) {
  const ranks = [...game.players].sort((a, b) => b.coins - a.coins);
  const top = Math.max(1, ranks[0]!.coins);
  const winner = ranks[0]!;
  const color = (p: (typeof ranks)[number]) => COLORS[game.players.indexOf(p)]!;
  // last place first, the winner last
  const reveal = (i: number) => 0.7 + (ranks.length - 1 - i) * 0.5;
  const crowned = reveal(0) + 0.15;
  return (
    <motion.div
      className="absolute inset-0 z-[30] grid place-items-center overflow-hidden [background:radial-gradient(circle_at_50%_38%,rgba(140,42,27,0.72),rgba(24,8,3,0.93))]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
    >
      {/* slowly turning rays */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[38%] size-[180vmax] [translate:-50%_-50%] [background:repeating-conic-gradient(rgba(255,214,110,0.13)_0deg_9deg,transparent_9deg_22deg)] [mask-image:radial-gradient(circle,#000_6%,transparent_55%)]"
        animate={{ rotate: 360 }}
        transition={{ duration: 70, repeat: Infinity, ease: 'linear' }}
      />
      <div className="relative grid max-h-full w-full justify-items-center overflow-y-auto p-[16px]">
        <motion.section
          className={`[@media(min-width:1300px)_and_(min-height:850px)]:[zoom:1.35] [@media(min-width:1800px)_and_(min-height:1100px)]:![zoom:1.6] relative grid w-[min(560px,100%)] justify-items-center gap-[12px] p-[22px_24px] text-center max-[560px]:p-[14px] ${PANEL}`}
          role="dialog"
          aria-label="Siegerehrung"
          initial={{ y: 60, scale: 0.9 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ type: 'spring', duration: 0.7, bounce: 0.3 }}
        >
          <small className={LABEL}>Roma · Triumphus</small>

          {/* the winner's throne */}
          <motion.div
            className="relative grid w-full justify-items-center gap-[4px] overflow-hidden rounded-[14px] p-[14px_12px_16px] [border:3px_solid_#f2be76] [background:linear-gradient(180deg,#b9452c,#8c2a1b_55%,#5a150c)] [color:#ffefc9] [box-shadow:0_0_34px_rgba(255,200,90,0.55),inset_0_1px_0_rgba(255,226,170,0.5)]"
            initial={{ opacity: 0, scale: 0.4, rotateX: 70 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0 }}
            transition={{ delay: crowned, type: 'spring', duration: 0.9, bounce: 0.45 }}
          >
            <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[30%] [background:linear-gradient(90deg,transparent,rgba(255,240,200,0.4),transparent)]" />
            <div className="flex items-end justify-center gap-[12px]">
              <Laurel className="mb-[14px] w-[78px] [scale:-1_1] max-[560px]:w-[48px]" />
              <motion.div className="h-[96px] w-[84px]" initial={{ y: -40 }} animate={{ y: 0 }} transition={{ delay: crowned + 0.2, type: 'spring', duration: 0.8, bounce: 0.6 }}>
                <Bust color={color(winner)} />
              </motion.div>
              <Laurel className="mb-[14px] w-[78px] max-[560px]:w-[48px]" />
            </div>
            <h1 className={`![margin:0] !text-[clamp(24px,6vw,36px)] uppercase [letter-spacing:0.1em] [text-shadow:0_3px_0_#3d0f07] ${SERIF}`}>{winner.name} gewinnt!</h1>
            <b className="flex items-center gap-[8px] text-[30px] [font-variant-numeric:tabular-nums] [color:#ffd66e]">
              <Coin className="size-[34px] !text-[17px]" />
              <Count to={winner.coins} after={crowned + 0.3} />
              <span className="text-[14px] [color:#ffefc9]">Sesterzen</span>
            </b>
            <CoinLine className="max-w-[320px] [color:#ffefc9]" />
          </motion.div>

          <ol className="!m-0 grid w-full list-none gap-[8px] !p-0">
            {ranks.slice(1).map((p, n) => {
              const i = n + 1,
                place = 1 + ranks.findIndex((q) => q.coins === p.coins);
              return (
                <motion.li
                  key={p.id}
                  className="relative grid grid-cols-[38px_34px_1fr_auto] items-center gap-[10px] overflow-hidden rounded-[12px] p-[7px_14px_7px_8px] text-left [background:#fbeccb] [box-shadow:inset_0_0_0_2px_#c99a63,0_4px_0_#b07c46]"
                  initial={{ opacity: 0, x: i % 2 ? -90 : 90, scale: 0.9 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  transition={{ delay: reveal(i), type: 'spring', duration: 0.6, bounce: 0.4 }}
                >
                  <motion.span
                    aria-hidden
                    className="absolute inset-y-0 left-0 origin-left opacity-30"
                    style={{ background: `linear-gradient(90deg,transparent,${color(p)})`, width: (p.coins / top) * 100 + '%' }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: reveal(i) + 0.15, duration: 0.8, ease: [0.65, 0, 0.35, 1] }}
                  />
                  <b
                    className="relative grid size-[34px] place-items-center rounded-full [font:900_15px/1_var(--font-sans)] [border:2px_solid_#fff3d0] [color:#3a170c] [box-shadow:0_3px_6px_rgba(60,10,4,0.45)]"
                    style={{ background: MEDALS[place - 1] ?? '#e6c38a' }}
                  >
                    {place}
                  </b>
                  <span className="relative h-[40px] w-[34px]">
                    <Bust color={color(p)} />
                  </span>
                  <span className="relative truncate text-[16px] font-bold">{p.name}</span>
                  <b className="relative flex items-center gap-[6px] whitespace-nowrap text-[18px] [font-variant-numeric:tabular-nums]">
                    <Count to={p.coins} after={reveal(i) + 0.15} />
                    <Coin className="size-[20px]" />
                  </b>
                </motion.li>
              );
            })}
          </ol>
          <div className="flex flex-wrap items-center justify-center gap-[10px]">
            {host ? (
              <button className={PRIMARY} onClick={restart}>
                Revanche
              </button>
            ) : (
              <p className="![margin:0] text-[13px] [color:#7a4a2c]">Der Host kann die Revanche starten.</p>
            )}
            <button className={BTN} onClick={leave}>
              Verlassen
            </button>
          </div>
        </motion.section>
      </div>
      <FbConfetti delay={crowned + 0.2} />
    </motion.div>
  );
}
