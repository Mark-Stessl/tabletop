import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { pecunia as P } from '@tabletop/shared';
import images from './actions.jpg';
import { PrintedGuest } from './Details';
import { paintCard } from '../../scene/pecunia/cardFace';
import { dealing, FLIGHT_TIME, handSpot, SHUFFLE_TIME } from '../../scene/pecunia/deal';
import { guestName } from '../../scene/pecunia/guests';
import { XIcon } from '../common';
import { BTN, CHISEL, CLOSE, Coin, LABEL, PANEL, PRIMARY } from './marble';

export const imageIndex: Record<P.Trick, number> = {
  haste: 0,
  front: 1,
  fish: 2,
  villa: 3,
  swap: 4,
  tip: 5,
  back: 6,
  bribe: 7,
  clean: 8,
  rumor: 9,
};
export function Art({ kind, className = '' }: { kind: P.Trick; className?: string }) {
  const i = imageIndex[kind];
  return (
    <i
      className={`block flex-none aspect-square bg-no-repeat [background-size:400%_300%] mix-blend-multiply ${className}`}
      aria-hidden
      style={{
        backgroundImage: 'url(' + images + ')',
        backgroundPosition: ((i % 4) * 100) / 3 + '% ' + Math.floor(i / 4) * 50 + '%',
      }}
    />
  );
}
export function reason(k: P.Trick, game: P.View) {
  const p = game.players[game.current];
  switch (k) {
    case 'bribe':
      return !p.coins ? 'Du brauchst eine Sesterze.' : 'Es fehlen zwei Karten zum Nachziehen.';
    case 'clean':
      return 'Zwei eigene Gäste mit Markern nötig.';
    case 'haste':
      return 'Kein eigener Gast hat noch Marker.';
    case 'villa':
      return 'Deine Villa ist bereits geöffnet.';
    case 'fish':
      return 'Bei den anderen sitzt noch niemand.';
    case 'rumor':
      return 'Niemand sonst hat Handkarten.';
    default:
      return 'Momentan fehlt ein gültiges Ziel.';
  }
}
const titles: Partial<Record<P.Trick, string>> = {
  front: 'Vor\u00addrängler',
  fish: 'Fisch\u00advergiftung',
  clean: 'Frühjahrs\u00adputz',
  swap: 'Latrinen\u00adwechsel',
  tip: 'Trink\u00adgeld',
  bribe: 'Be\u00adstechung',
};
/** the very same back as the cards lying on the table */
export function CardBack() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = ref.current?.getContext('2d');
      if (!c) return;
      c.setTransform(2, 0, 0, 2, 0, 0);
      paintCard(c, img, { back: '#86201b', label: 'AKTION' });
    };
    img.src = images;
  }, []);
  return <canvas ref={ref} width={480} height={640} className="size-full rounded-[10px]" />;
}

/** a new card lies face down on the table first; from there it comes up, turns over, rests and glides into the hand */
function Dealt({ n, of, wait, children }: { n: number; of: number; wait: number; children: ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const still = useReducedMotion();
  useLayoutEffect(() => {
    const el = scope.current;
    const slot = el.parentElement as HTMLElement;
    const card = el.firstElementChild as HTMLElement;
    if (still) {
      el.style.opacity = '1';
      return;
    }
    let stopped = false;
    const r = el.getBoundingClientRect();
    const ratio = r.height / r.width;
    // the card flies at its real size (left, top, width, height) and never as a scaled picture, so it stays sharp
    slot.style.minHeight = r.height + 'px';
    Object.assign(el.style, { position: 'fixed', margin: '0', zIndex: '30', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    const scale = Math.max(1, Math.min(1.9, (innerWidth - 40) / (of * (r.width + 14)), (innerHeight * 0.46) / r.height));
    const W = r.width * scale;
    const cx = innerWidth / 2 + (n - (of - 1) / 2) * (W + 16);
    const cy = innerHeight * 0.46;
    const soft = [0.65, 0, 0.35, 1] as const;
    animate(card, { rotateY: 180, transformPerspective: 1100 }, { duration: 0 });
    dealing.until = performance.now() + (wait + n * 0.15 + 3.6) * 1000;
    const done = () => {
      for (const k of ['position', 'margin', 'zIndex', 'left', 'top', 'width', 'height']) el.style.removeProperty(k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()));
      slot.style.minHeight = '';
    };
    (async () => {
      // the table says where the face-down card landed
      await new Promise((go) => setTimeout(go, (wait + n * 0.15) * 1000));
      if (stopped) return;
      const W0 = r.width * 0.42;
      const from = handSpot.known ? { x: handSpot.x, y: handSpot.y } : { x: cx, y: cy - 120 };
      await animate(
        el,
        { left: [from.x - W0 / 2, cx - W / 2], top: [from.y - (W0 * ratio) / 2, cy - (W * ratio) / 2], width: [W0, W], height: [W0 * ratio, W * ratio], opacity: [0, 1] },
        { duration: 0.8, ease: soft, opacity: { duration: 0.15 } },
      );
      if (stopped) return;
      await animate(card, { rotateY: 0 }, { duration: 0.8, delay: 0.1, ease: soft });
      if (stopped) return;
      await new Promise((go) => setTimeout(go, 750));
      if (stopped) return;
      const to = slot.getBoundingClientRect();
      await animate(el, { left: to.left, top: to.top, width: to.width, height: to.width * ratio }, { duration: 1, ease: soft });
      done();
    })();
    return () => {
      stopped = true;
      done();
    };
  }, []);
  return (
    <div className="relative flex min-w-0 flex-[0_1_134px]">
      <div ref={scope} className="relative flex min-w-0 flex-1" style={{ opacity: 0 }}>
        <div className="relative flex w-full [transform-style:preserve-3d]">
          <div className="flex w-full [backface-visibility:hidden]">{children}</div>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px] [backface-visibility:hidden] [transform:rotateY(180deg)] [box-shadow:0_14px_26px_-10px_rgba(0,0,0,0.7)]"
          >
            <CardBack />
          </span>
        </div>
      </div>
    </div>
  );
}

const FLOW = { duration: 0.5, ease: [0.65, 0, 0.35, 1] } as const;

export type Target = {
  id: string;
  owner: number;
  ownerName: string;
  color: string;
  guest?: P.Guest;
  /** the one line that matters: rounds left or the place in the queue */
  note?: string;
  cards?: number;
};

/** the guests or players a card can hit, as pictures to tap; several owners get their own tab */
function Picker({ targets, pick }: { targets: Target[]; pick: (id: string) => void }) {
  const owners = [...new Map(targets.map((t) => [t.owner, t])).values()];
  const [chosen, setChosen] = useState<number>();
  const owner = owners.some((o) => o.owner === chosen) ? chosen! : owners[0]?.owner;
  if (targets[0]?.cards !== undefined)
    return (
      <div className="flex flex-wrap justify-center gap-[10px]">
        {targets.map((t) => (
          <motion.button
            key={t.id}
            className="grid w-[120px] justify-items-center gap-[7px] rounded-[12px] p-[12px_8px] cursor-pointer [border:2px_solid_#c07a28] [background:#fbeccb] ![color:#3a170c] hover:[border-color:#8c2a1b]"
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => pick(t.id)}
          >
            <b className="flex items-center gap-[6px] [font:800_13px/1.1_var(--font-sans)]">
              <i className="size-[10px] rounded-full" style={{ background: t.color }} />
              {t.ownerName}
            </b>
            <span className="flex" aria-hidden>
              {Array.from({ length: Math.min(t.cards!, 5) }, (_, i) => (
                <i key={i} className="-ml-[10px] h-[36px] w-[26px] rounded-[4px] first:ml-0 [border:2px_solid_#f2be76] [background:#8c2a1b]" />
              ))}
            </span>
            <small className="[font:700_12px/1_var(--font-sans)] [color:#7a4a2c]">{t.cards} Karten</small>
          </motion.button>
        ))}
      </div>
    );
  return (
    <div className="grid w-full justify-items-center gap-[10px]">
      {owners.length > 1 && (
        <div className="flex flex-wrap justify-center gap-[6px]" role="tablist" aria-label="Wessen Latrine">
          {owners.map((o) => (
            <button
              key={o.owner}
              role="tab"
              aria-selected={o.owner === owner}
              className="relative flex items-center gap-[6px] rounded-[999px] px-[13px] py-[8px] cursor-pointer [border:1px_solid_#8c2a1b] [background:#fbeccb] ![color:#6e1d10] ![font:800_13px/1_var(--font-sans)] [transition:color_0.25s] aria-selected:![color:#ffefc9]"
              onClick={() => setChosen(o.owner)}
            >
              {o.owner === owner && (
                <motion.span layoutId="pn-owner" className="absolute inset-0 rounded-[999px] [background:#8c2a1b]" transition={FLOW} />
              )}
              <i className="relative size-[10px] rounded-full [box-shadow:0_0_0_1.5px_#fff6]" style={{ background: o.color }} />
              <span className="relative">{o.ownerName}</span>
            </button>
          ))}
        </div>
      )}
      <motion.div layout transition={FLOW} className="relative flex w-full flex-wrap justify-center gap-[10px] pt-[6px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {targets
            .filter((t) => t.owner === owner)
            .map((t) => (
              <motion.button
                key={t.id}
                layout
                transition={FLOW}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="grid w-[132px] grid-cols-[minmax(0,1fr)] justify-items-center gap-[6px] rounded-[12px] p-[6px] cursor-pointer [border:2px_solid_#c07a28] [background:#fbeccb] ![color:#3a170c] [transition:border-color_0.2s,box-shadow_0.2s] hover:[border-color:#8c2a1b] hover:[box-shadow:0_10px_18px_-10px_rgba(60,10,4,0.8)] max-[820px]:w-[94px] [@media(max-height:760px)]:w-[104px]"
                whileHover={{ y: -6 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => pick(t.id)}
                aria-label={t.guest!.group + ' ' + guestName(t.guest!) + ', ' + t.note + ', ' + t.guest!.fee + ' Sesterzen'}
              >
                <PrintedGuest guest={t.guest!} />
                <span className="flex flex-wrap items-center justify-center gap-x-[5px] gap-y-[3px] text-center [font:800_11.5px/1.15_var(--font-sans)] max-[820px]:![font-size:11px]">
                  {t.note}
                  <span className="flex items-center gap-[2px]">
                    · {t.guest!.fee}
                    <Coin className="size-[13px]" />
                  </span>
                </span>
              </motion.button>
            ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
export function Hand({
  game,
  mine,
  me,
  card,
  choose,
  preview,
  close,
  targets,
  hint,
  pick,
  play,
  back,
  first,
}: {
  game: P.View;
  mine: boolean;
  me: number;
  card?: P.Trick;
  preview?: P.Trick;
  close: () => void;
  choose: (k: P.Trick) => void;
  /** what the chosen card can be aimed at right now */
  targets: Target[];
  hint: string;
  pick: (id: string) => void;
  play: () => void;
  /** undoes the first of two picks */
  back?: () => void;
  /** the guest already chosen for a two-part card */
  first?: P.Guest;
}) {
  const [from, setFrom] = useState({ i: -1, x: 0, y: 0 });
  const can = (k: P.Trick) => game.choices.some((c) => c.card === k);
  const aimed = !!preview && game.choices.some((o) => o.card === preview && o.targets.length > 0);
  const mid = (game.hand.length - 1) / 2;
  // one key per physical card (kind and how many of it), so only new cards are dealt in
  const count: Record<string, number> = {};
  const keys = game.hand.map((k) => k + (count[k] = (count[k] ?? 0) + 1));
  // when the view closes and the game has moved on since it opened, the card was played
  const view = useRef({ open: false, seq: game.seq, played: false });
  if (preview && !view.current.open) view.current = { open: true, seq: game.seq, played: false };
  if (!preview && view.current.open) view.current = { open: false, seq: game.seq, played: game.seq !== view.current.seq };
  const delays = useRef(new Map<string, { n: number; of: number; wait: number }>());
  // a card you just drew is still flying to your place; after an empty deck it is shuffled first
  const pile = useRef({ seq: game.seq, size: game.remaining[1]!, shuffled: false });
  if (pile.current.seq !== game.seq) pile.current = { seq: game.seq, size: game.remaining[1]!, shuffled: game.remaining[1]! > pile.current.size };
  const drew = game.event === 'draw' && (game.current + game.players.length - 1) % game.players.length === me;
  const wait = drew ? FLIGHT_TIME + (pile.current.shuffled ? SHUFFLE_TIME : 0) : 0.1;
  for (const key of delays.current.keys()) if (!keys.includes(key)) delays.current.delete(key);
  const fresh = keys.filter((key) => !delays.current.has(key));
  fresh.forEach((key, n) => delays.current.set(key, { n, of: fresh.length, wait }));
  const playable = !!preview && mine && can(preview);
  return (
    <>
      <AnimatePresence custom={view.current.played}>
        {preview && (
          <motion.div key={preview + from.i} className="pointer-events-none absolute inset-0 z-[17] grid grid-cols-[minmax(0,1fr)] place-items-center p-[10px]">
            <motion.section
              data-pn="hand"
              className={`pointer-events-auto relative flex max-h-full flex-col items-center gap-[10px] overflow-y-auto text-center p-[20px] max-[820px]:p-[12px] max-[820px]:gap-[7px] ${PANEL} ${
                aimed && mine ? 'w-[580px] max-w-full min-w-0' : 'w-[340px] max-w-full max-[820px]:w-[280px]'
              }`}
              aria-label="Aktionskarte"
              custom={false}
              variants={{
                hand: { x: from.x, y: from.y, scale: 0.28, opacity: 0 },
                table: { x: 0, y: 0, scale: 1, opacity: 1, transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1], opacity: { duration: 0.35 } } },
                gone: (played: boolean) =>
                  played
                    ? { scale: 0.86, opacity: 0, transition: { duration: 0.25, ease: 'easeIn' } }
                    : { x: from.x, y: from.y, scale: 0.28, opacity: 0, transition: { duration: 0.5, ease: [0.65, 0, 0.35, 1] } },
              }}
              initial="hand"
              animate="table"
              exit="gone"
            >
              <button className={`absolute right-[8px] top-[8px] size-[32px] [&>svg]:size-[14px] ${CLOSE}`} aria-label="Karte zurücklegen" onClick={close}>
                <XIcon />
              </button>
              {aimed && mine ? (
                <div className="flex w-full items-center gap-[12px] pr-[34px] text-left">
                  <Art kind={preview} className="w-[86px] max-[820px]:w-[58px]" />
                  <div className="grid gap-[5px]">
                    <h3 className={`![margin:0] !text-[19px] max-[820px]:!text-[15px] ${CHISEL} [letter-spacing:0.05em]`}>{P.tricks[preview][0]}</h3>
                    <p className="![margin:0] text-[12.5px] leading-[1.4]">{P.tricks[preview][1]}</p>
                  </div>
                </div>
              ) : (
                <>
                  <Art kind={preview} className="w-[190px] max-[820px]:w-[130px] [@media(max-height:540px)]:w-[84px]" />
                  <small className={LABEL}>Actio · {P.tricks[preview][2]}× im Spiel</small>
                  <h3 className={`![margin:0] !text-[23px] max-[820px]:!text-[17px] ${CHISEL} [letter-spacing:0.06em]`}>{P.tricks[preview][0]}</h3>
                  <p className="![margin:0] text-[14.5px] leading-[1.45] max-[820px]:text-[12.5px]">{P.tricks[preview][1]}</p>
                </>
              )}
              {!mine ? (
                <i className="text-[12.5px] [color:#9a4a1c]">Spielbar in deinem Zug</i>
              ) : !playable ? (
                <p className="![margin:0] w-full rounded-[8px] p-[8px] text-[12.5px] font-semibold [background:#f0d6a4]">{reason(preview, game)}</p>
              ) : aimed ? (
                <>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.p
                      key={hint}
                      className="![margin:0] w-full rounded-[8px] p-[8px] text-[13px] font-bold [background:#8c2a1b] [color:#ffefc9]"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={FLOW}
                    >
                      {hint}
                    </motion.p>
                  </AnimatePresence>
                  <AnimatePresence initial={false}>
                    {first && (
                      <motion.div
                        key={first.id}
                        className="flex flex-none items-center gap-[12px] rounded-[12px] p-[9px_14px] [background:#f0d6a4] [box-shadow:inset_0_0_0_2px_#c07a28]"
                        initial={{ opacity: 0, scale: 0.7, y: 24 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={FLOW}
                      >
                        <div className="w-[64px]">
                          <PrintedGuest guest={first} />
                        </div>
                        <span aria-hidden className="text-[22px] [color:#8c2a1b]">
                          ⇄
                        </span>
                        <span className="grid h-[85px] w-[64px] place-items-center rounded-[8px] text-[24px] font-bold [border:2px_dashed_#8c2a1b] [color:#8c2a1b]">
                          ?
                        </span>
                        <button className={`!min-h-[34px] !px-[12px] ${BTN}`} onClick={back}>
                          ↶ Ändern
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <Picker targets={targets} pick={pick} />
                </>
              ) : (
                <motion.button className={`relative w-full flex-none overflow-hidden ${PRIMARY}`} whileTap={{ scale: 0.95 }} onClick={play}>
                  Ausspielen
                  <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,235,190,0.55),transparent)]" />
                </motion.button>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
      <div
        data-pn="hand"
        className="absolute inset-x-0 bottom-0 z-[12] flex justify-center items-end gap-[8px] px-[10px] pb-[calc(var(--safe-b)+10px)] pointer-events-none max-[820px]:gap-[4px] max-[540px]:pb-[calc(var(--safe-b)+8px)]"
        aria-label="Deine Aktionskarten"
      >
        {game.hand.map((k, i) => (
          <Dealt key={keys[i]} {...delays.current.get(keys[i]!)!}>
          <motion.button
            disabled={mine && (game.phase === 'tick' || game.phase === 'pay')}
            aria-pressed={card === k && i === from.i}
            className={`relative flex w-full min-w-0 flex-col items-center gap-[2px] h-[clamp(120px,17vh,188px)] p-[6px_5px_5px] rounded-[10px] cursor-pointer pointer-events-auto disabled:cursor-default [background:linear-gradient(170deg,#fbeccb,#e6c38a)] ![color:#4a1a0c] [border:2px_solid_#c07a28] [box-shadow:0_10px_18px_-8px_rgba(0,0,0,0.65)] data-[ready]:[box-shadow:0_0_0_2px_#ffe28c,0_0_18px_2px_rgba(255,214,110,0.65)] data-[dim]:[filter:grayscale(0.6)_brightness(0.92)] aria-pressed:[border-color:#8c2a1b] max-[820px]:h-[122px] max-[820px]:p-[3px] [@media(max-height:540px)]:h-[84px]`}
            data-ready={(mine && can(k)) || undefined}
            data-dim={(mine && !can(k)) || undefined}
            style={{ visibility: preview === k && from.i === i ? 'hidden' : 'visible' }}
            initial={false}
            animate={{ y: Math.abs(i - mid) * 3, rotate: (i - mid) * 2.4, opacity: 1 }}
            whileHover={{ y: -14, rotate: 0, scale: 1.06 }}
            transition={{ type: 'spring', duration: 0.4, bounce: 0.25 }}
            onClick={(e) => {
              if (preview === k && from.i === i) {
                close();
                return;
              }
              const b = e.currentTarget.getBoundingClientRect();
              setFrom({ i, x: b.left + b.width / 2 - innerWidth / 2, y: b.top + b.height / 2 - innerHeight / 2 });
              choose(k);
            }}
            aria-label={P.tricks[k][0] + '. ' + P.tricks[k][1]}
          >
            <span aria-hidden="true" className="absolute top-[3px] right-[5px] [font:800_10px/1_var(--font-sans)] [color:#9a4a1c]">
              {P.tricks[k][2]}×
            </span>
            <span className="grid w-full min-h-0 flex-1 place-items-center">
              <Art kind={k} className="w-[min(100%,calc(clamp(120px,17vh,188px)-50px))] max-[820px]:w-[min(100%,88px)] [@media(max-height:540px)]:w-[min(100%,70px)]" />
            </span>
            <span className="grid min-h-[2em] w-full place-content-center overflow-hidden text-center [font:700_13px/1.04_var(--font-sans)] [hyphens:manual] max-[820px]:text-[9.5px] [@media(max-height:540px)]:hidden">
              {titles[k] ?? P.tricks[k][0]}
            </span>
          </motion.button>
          </Dealt>
        ))}
      </div>
    </>
  );
}
