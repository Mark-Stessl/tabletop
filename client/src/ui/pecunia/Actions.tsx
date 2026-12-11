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
export function Hand({
  game,
  mine,
  me,
  card,
  choose,
}: {
  game: P.View;
  mine: boolean;
  me: number;
  card?: P.Trick;
  choose: (k: P.Trick) => void;
}) {
  const can = (k: P.Trick) => game.choices.some((c) => c.card === k);
  return (
    <>
      <div className="pn-hand" aria-label="Deine Aktionskarten">
        {game.hand.map((k, i) => (
          <button
            key={i}
            aria-pressed={card === k}
            data-dealt={
              game.event === 'draw' &&
              (game.current + game.players.length - 1) % game.players.length === me &&
              i === game.hand.length - 1
            }
            data-ready={mine && can(k)}
            onClick={() => choose(k)}
            aria-label={P.tricks[k][0] + '. ' + P.tricks[k][1]}
          >
            <Art kind={k} />
            <span>
              {P.tricks[k][0]}
              <small>× {P.tricks[k][2]} im Spiel</small>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
