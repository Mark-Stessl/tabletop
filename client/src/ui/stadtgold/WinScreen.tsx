// The end of a match: the winner on a gold stage (their figure in 3D, name, what they own), made to be
// screenshotted; the other places stay small below.

import { lazy, Suspense, useState } from 'react';
import { motion } from 'motion/react';
import { stadtgold, type SgSeat, type SgToken } from '@tabletop/shared';
import { CoinLine } from '../MatchCoins';
import { FbConfetti } from '../farbblitz/FbConfetti';
import { TokenIcon } from './TokenIcon';
import { money, playerName } from './sg';

const Figure = lazy(() => import('./CharacterPreview'));

const COINS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 47) % 100,
  size: 12 + ((i * 7) % 14),
  delay: ((i * 13) % 30) / 10,
  time: 3.2 + ((i * 11) % 20) / 10,
  turn: i % 2 ? 320 : -320,
}));

export function SgGameOver({
  game,
  seats,
  myId,
  onAgain,
  onHome,
  onViewBoard,
}: {
  game: stadtgold.State;
  seats: SgSeat[];
  myId: string | null;
  onAgain?: () => void;
  onHome: () => void;
  onViewBoard: () => void;
}) {
  const ev = [...game.history].reverse().find((e) => e.event.type === 'gameOver')?.event as
    | Extract<stadtgold.GameEvent, { type: 'gameOver' }>
    | undefined;
  // ranking from the event; eliminated players follow (last out = better)
  const ranked = ev?.ranking ?? stadtgold.activePlayers(game).map((p) => ({ player: p.id, netWorth: stadtgold.netWorth(game, p.id) })).sort((a, b) => b.netWorth - a.netWorth);
  const out = game.players.filter((p) => !ranked.some((r) => r.player === p.id)).sort((a, b) => (b.outRank ?? 0) - (a.outRank ?? 0));
  const rows = [...ranked.map((r) => ({ id: r.player, worth: r.netWorth as number | null })), ...out.map((p) => ({ id: p.id, worth: null }))];
  const winner = game.winner ?? rows[0]?.id ?? '';
  const p = game.players.find((x) => x.id === winner);
  const token = (seats.find((s) => s.id === winner)?.token ?? null) as SgToken | null;
  const color = p?.color ?? '#e0ae3a';
  const name = playerName(game, seats, winner);
  const owned = game.owners.flatMap((o, i) => (o === winner ? [i] : []));
  const stats = [
    { label: 'Vermögen', value: money(rows.find((r) => r.id === winner)?.worth ?? 0) },
    { label: 'Grundstücke', value: owned.length },
    { label: 'Häuser', value: owned.reduce((n, i) => n + ((game.buildings[i] ?? 0) < 5 ? (game.buildings[i] ?? 0) : 0), 0) },
    { label: 'Hotels', value: owned.filter((i) => game.buildings[i] === 5).length },
  ];
  // the figure needs WebGL; without it the portrait stands on the stage
  const [webgl] = useState(() => !!document.createElement('canvas').getContext('webgl2'));
  const portrait = <TokenIcon token={token} color={color} size={130} />;

  return (
    <motion.div
      className="pointer-events-auto absolute inset-0 z-[60] overflow-hidden text-[#fff8ec]"
      style={{ background: `radial-gradient(ellipse at 50% 34%, color-mix(in oklab, ${color} 55%, #1d2c4d), #111a2e 55%, #070b15)` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ duration: 0.5 }}
      role="dialog"
      aria-modal
      aria-labelledby="sg-over-title"
    >
      {/* slowly turning rays behind the winner */}
      <motion.i
        className="pointer-events-none absolute left-1/2 top-[34%] size-[180vmax] -ml-[90vmax] -mt-[90vmax] opacity-[0.16] [background:repeating-conic-gradient(from_0deg,_#f7d98a_0_5deg,_transparent_5deg_15deg)] [mask-image:radial-gradient(circle,_#000,_transparent_52%)] motion-reduce:hidden"
        aria-hidden
        animate={{ rotate: 360 }}
        transition={{ duration: 80, ease: 'linear', repeat: Infinity }}
      />
      {COINS.map((c, i) => (
        <motion.i
          key={i}
          className="pointer-events-none absolute -top-[30px] h-full motion-reduce:hidden"
          style={{ left: `${c.left}%`, width: c.size }}
          aria-hidden
          initial={{ y: '-4%' }}
          animate={{ y: '108%' }}
          transition={{ duration: c.time, delay: c.delay, ease: 'linear', repeat: Infinity, repeatDelay: 0.8 }}
        >
          <motion.i
            className="block aspect-square w-full rounded-full [background:radial-gradient(circle_at_35%_30%,_#fff1b0,_#e0ae3a_60%,_#8a6a1c)] shadow-[0_0_10px_rgba(247,217,138,0.6)]"
            animate={{ rotateY: c.turn }}
            transition={{ duration: c.time, ease: 'linear', repeat: Infinity }}
          />
        </motion.i>
      ))}
      <FbConfetti delay={0.5} />

      <div className="absolute inset-0 flex overflow-y-auto p-[16px]">
        <div className="relative m-auto flex w-full max-w-[640px] flex-col items-center text-center">
          <motion.span
            className="text-[13px] font-extrabold uppercase tracking-[0.5em] text-[#f7d98a] [font-family:var(--font-display)]"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            {ev?.reason === 'timeLimit' ? 'Stadtgold · Zeit abgelaufen' : 'Stadtgold'}
          </motion.span>

          <motion.svg
            className="mt-[6px] w-[86px] drop-shadow-[0_6px_14px_rgba(224,174,58,0.7)]"
            viewBox="0 0 64 40"
            aria-hidden
            initial={{ opacity: 0, y: -60, rotate: -18 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 12, delay: 0.7 }}
          >
            <path d="M4 34 2 8l15 12L32 2l15 18L62 8l-2 26z" fill="#f2c24b" stroke="#8a5d00" strokeWidth="2" strokeLinejoin="round" />
            <path d="M5 34h54v5H5z" fill="#c98f1c" />
            <circle cx="32" cy="25" r="4" fill={color} stroke="#fff1b0" strokeWidth="1.5" />
          </motion.svg>

          {/* the stage: the winner's figure in a gold ring */}
          <motion.div
            className="relative mt-[2px] grid h-[clamp(160px,31vh,300px)] w-[clamp(220px,40vh,360px)] place-items-center"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 180, damping: 16, delay: 0.35 }}
          >
            <i className="pointer-events-none absolute inset-x-[6%] bottom-0 h-[18%] rounded-[50%] [background:radial-gradient(ellipse,_rgba(247,217,138,0.75),_rgba(224,174,58,0.2)_55%,_transparent_72%)]" aria-hidden />
            {token && webgl ? (
              <div className="absolute inset-0">
                <Suspense fallback={<div className="grid h-full place-items-center">{portrait}</div>}>
                  <Figure token={token} color={color} lang="de" bare />
                </Suspense>
              </div>
            ) : (
              portrait
            )}
          </motion.div>

          <motion.h2
            id="sg-over-title"
            className="m-0 max-w-full break-words bg-[linear-gradient(180deg,#fff3c9,#e0ae3a_60%,#b07d1f)] bg-clip-text px-[8px] pb-[6px] text-[clamp(40px,8vh,76px)] font-extrabold leading-[1.1] text-transparent drop-shadow-[0_3px_0_rgba(0,0,0,0.5)] [font-family:var(--font-display)]"
            initial={{ opacity: 0, scale: 1.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.55 }}
          >
            {name}
          </motion.h2>
          <p className="m-0 text-[clamp(18px,3vh,26px)] font-bold [font-family:var(--font-display)]">{winner === myId ? 'Du hast gewonnen!' : 'hat Stadtgold gewonnen!'}</p>

          <motion.dl
            className="m-0 mt-[14px] flex flex-wrap justify-center gap-[8px] max-[480px]:grid max-[480px]:grid-cols-2"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 }}
          >
            {stats.map((s) => (
              <div key={s.label} className="min-w-[96px] rounded-[14px] border border-solid border-[rgba(247,217,138,0.45)] bg-[rgba(9,14,28,0.6)] px-[14px] py-[8px]">
                <dd className="m-0 text-[22px] font-extrabold tabular-nums text-[#f7d98a]">{s.value}</dd>
                <dt className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-70">{s.label}</dt>
              </div>
            ))}
          </motion.dl>

          {rows.length > 1 && (
            <ol className="m-0 mt-[12px] flex list-none flex-wrap justify-center gap-[6px] p-0" aria-label="Weitere Plätze">
              {rows
                .filter((r) => r.id !== winner)
                .map((r, i) => {
                  const q = game.players.find((x) => x.id === r.id);
                  return (
                    <li key={r.id} className="flex items-center gap-[6px] rounded-full bg-[rgba(9,14,28,0.55)] py-[4px] pl-[6px] pr-[12px] text-[13px]">
                      <span className="w-[18px] font-extrabold text-[#f7d98a]">{i + 2}.</span>
                      <TokenIcon token={seats.find((s) => s.id === r.id)?.token ?? null} color={q?.color ?? '#888'} size={22} />
                      <span className="max-w-[140px] truncate font-semibold">{playerName(game, seats, r.id)}</span>
                      <span className="tabular-nums opacity-60">{r.worth === null ? 'bankrott' : money(r.worth)}</span>
                    </li>
                  );
                })}
            </ol>
          )}

          <CoinLine />
          <div className="mt-[14px] flex flex-wrap items-center justify-center gap-[10px]">
            {onAgain ? (
              <button type="button" className="btn btn--primary btn--lg sg-btn-gold min-w-[220px]" onClick={onAgain}>
                Nochmal spielen
              </button>
            ) : (
              <span className="text-[14px] opacity-75">Der Host kann noch eine Runde starten.</span>
            )}
            <button type="button" className="btn btn--ghost !text-[#fff8ec]" onClick={onHome}>
              Zur Startseite
            </button>
            <button type="button" className="btn btn--ghost !text-[#fff8ec]" onClick={onViewBoard}>
              Brett ansehen
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
