import React from 'react';
import { createRoot } from 'react-dom/client';
import NumberFlow from '@number-flow/react';
import { motion, MotionConfig } from 'motion/react';
import { Toaster, toast } from 'sonner';

const seats = [
  ['☾', '#87eaff'], ['☀', '#ffc782'], ['✧', '#b3ffb9'],
  ['♢', '#f5aaff'], ['✶', '#ff9797'], ['☄', '#c5b1ff'],
];
const phases = {
  trump: 'Trumpfwahl', bid: 'Ansagen', play: 'Stich',
  trick: 'Stich', round: 'Rundenwertung', end: 'Endstand',
};

function Scoreboard({ game, played }) {
  const { phase, players, round, completed } = game;
  const finished = phase === 'round' || phase === 'end';
  const bids = players.filter(p => p.bid !== null).length;
  const current = phase === 'bid' ? bids : phase === 'play' ? completed + 1 : completed;
  const max = phase === 'bid' ? players.length : round;
  return <>
    <h2>Punktestand</h2>
    <div id="phase">{phases[phase]}{!finished && phase !== 'trump' && ` · ${current} / ${max}`}</div>
    <div id="progress" aria-hidden="true">
      <motion.i initial={false} animate={{ scaleX: current / max }} style={{ transformOrigin: 'left' }} />
    </div>
    <table aria-label="Punktestand">
      <thead><tr><th>Spieler</th><th>Ansage</th><th>Stiche</th><th>Punkte</th></tr></thead>
      <tbody>{players.map((p, i) => {
        const active = !finished && game.turn === i;
        const [glyph, color] = seats[i];
        const exact = p.taken === p.bid;
        const missed = p.bid !== null && p.taken > p.bid;
        const result = finished || missed;
        return <tr key={i} aria-current={active || undefined} className={active ? 'active' : ''}>
          <td>
            <span className="seal" style={{ '--tone': color }} aria-hidden="true">
              {glyph}
              {active && <motion.span className="orbit" layoutId="wizard-turn"
                transition={{ type: 'spring', stiffness: 390, damping: 32 }} />}
            </span>
            {p.name}{i === game.dealer && <span aria-label="Geber"> ✦</span>}
            {played[i] && <small className="played" style={{ color: played[i].color }}>{played[i].name}</small>}
          </td>
          <td>{p.bid ?? '–'}</td>
          <td className={result ? exact ? 'hit' : 'miss' : ''}>
            <NumberFlow value={p.taken} />{result && (exact ? ' ✓' : ' ×')}
          </td>
          <td>
            <NumberFlow locales="de-DE" value={p.total} />
            {finished && <small className={exact ? 'hit' : 'miss'}>{p.delta > 0 ? '+' : ''}{p.delta}</small>}
          </td>
        </tr>;
      })}</tbody>
    </table>
    <small>✦ Geber · {game.variant ? 'Erzwungene Abweichung' : 'Klassisch'}</small>
  </>;
}

const root = createRoot(document.getElementById('scores'));
const notices = createRoot(document.getElementById('notices'));
notices.render(<Toaster theme="dark" position="top-center" visibleToasts={1}
  duration={2100} offset={12} mobileOffset={8} toastOptions={{ className: 'spell' }} />);

export function clearScores() {
  toast.dismiss();
  root.render(null);
}

export function updateScores(game, played) {
  root.render(<MotionConfig reducedMotion="user"><Scoreboard game={game} played={played} /></MotionConfig>);
  const { phase, players, turn } = game;
  if (phase === 'trick') {
    const winner = players[turn];
    toast(winner.name === 'Du' ? 'Du gewinnst den Stich!' : winner.name + ' gewinnt den Stich', {
      id: 'result', icon: '✦', description: played[turn].name + ' · Stiche ' + winner.taken + ' / ' + winner.bid,
    });
  } else if (phase === 'round' || phase === 'end') {
    const leaders = players.filter(p => p.total === Math.max(...players.map(q => q.total)));
    const hits = players.filter(p => p.bid === p.taken).map(p => p.name);
    toast(phase === 'end' ? 'Sieg · ' + leaders.map(p => p.name).join(' & ') : 'Runde ' + game.round + ' beendet', {
      id: 'result', icon: '✧', description: hits.length ? 'Genau getroffen · ' + hits.join(', ') : 'Keine Ansage getroffen',
    });
  } else {
    toast.dismiss('result');
  }
}
