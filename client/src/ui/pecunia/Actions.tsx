import { useState, type CSSProperties } from 'react';
import { pecunia as P } from '@tabletop/shared';
import images from './actions.jpg';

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
export function Art({ kind }: { kind: P.Trick }) {
  const i = imageIndex[kind];
  return (
    <i
      className="pn-art"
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
export function Hand({
  game,
  mine,
  me,
  card,
  choose,
  preview,
  close,
}: {
  game: P.View;
  mine: boolean;
  me: number;
  card?: P.Trick;
  preview?: P.Trick;
  close: () => void;
  choose: (k: P.Trick) => void;
}) {
  const [from, setFrom] = useState({ i: -1, x: 0, y: 0 });
  const can = (k: P.Trick) => game.choices.some((c) => c.card === k);
  return (
    <>
      {preview && (
        <section
          key={preview + from.i}
          className="pn-raised"
          data-target={game.choices.some((o) => o.card === preview && o.targets.length > 0)}
          aria-label="Aktionskarte"
          style={{ '--from-x': from.x + 'px', '--from-y': from.y + 'px' } as CSSProperties}
        >
          <button title="Zurück auf die Hand (Esc)" onClick={close}>
            ↶ Zurück
          </button>
          <Art kind={preview} />
          <div>
            <small>ACTIO　·　{P.tricks[preview][2]}× im Spiel</small>
            <h3>{P.tricks[preview][0]}</h3>
            <p>{P.tricks[preview][1]}</p>
            {!mine && <i>Spielbar im eigenen Zug</i>}
          </div>
        </section>
      )}
      <div className="pn-hand" aria-label="Deine Aktionskarten">
        {game.hand.map((k, i) => (
          <button
            key={i}
            disabled={mine && (game.phase === 'tick' || game.phase === 'pay')}
            aria-pressed={card === k && i === from.i}
            data-lifted={preview === k && from.i === i}
            data-dealt={
              game.event === 'draw' &&
              (game.current + game.players.length - 1) % game.players.length === me &&
              i === game.hand.length - 1
            }
            data-ready={mine && can(k)}
            onClick={(e) => {
              if (preview === k && from.i === i) {
                close();
                return;
              }
              const b = e.currentTarget.getBoundingClientRect();
              setFrom({ i, x: b.left + b.width / 2 - innerWidth / 2, y: innerHeight - b.top - b.height / 2 });
              choose(k);
            }}
            aria-label={P.tricks[k][0] + '. ' + P.tricks[k][1]}
          >
            <Art kind={k} />
            <sup aria-hidden="true">{P.tricks[k][2]}×</sup>
            <span>{titles[k] ?? P.tricks[k][0]}</span>
          </button>
        ))}
      </div>
    </>
  );
}
