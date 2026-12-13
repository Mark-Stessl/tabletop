import type { pecunia as P } from '@tabletop/shared';
const spots = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
export function Opening({ game, me, move }: { game: P.View; me: number; move: (key: string) => void }) {
  const { round, dice, winner, tiedAt } = game.opening!;
  const mine = game.current === me,
    done = winner !== undefined;
  const current = game.players[game.current].name;
  return (
    <section className="pn-opening" aria-label="Startwurf">
      <div className="pn-cup">
        <small>PECUNIA NON OLET　·　{round === 1 ? 'STARTWURF' : 'STECHEN ' + (round - 1)}</small>
        <h2>{done ? (mine ? 'Du beginnst!' : current + ' beginnt!') : 'Wer beginnt?'}</h2>
        <p>
          {done
            ? 'Höchster Wurf · ' + dice[game.current]
            : tiedAt
              ? 'Gleichstand bei ' + tiedAt + ' · Nur die Besten würfeln erneut.'
              : 'Jeder würfelt einmal. Der höchste Wurf beginnt.'}
        </p>
        <div className="pn-throws" key={round}>
          {dice.map((d, i) => (
            <div key={game.players[i].id} data-current={i === game.current} data-out={d < 0}>
              <div
                className="pn-die"
                key={d}
                data-rolled={d > 0}
                role="img"
                aria-label={d > 0 ? d + ' Augen' : d === 0 ? 'Ausstehend' : 'Ausgeschieden'}
              >
                {d <= 0
                  ? d === 0
                    ? '?'
                    : '–'
                  : spots[d].map((pos) => (
                      <i key={pos} style={{ gridArea: 1 + Math.floor(pos / 3) + ' / ' + (1 + (pos % 3)) }} />
                    ))}
              </div>
              <b>{i === me ? 'Du' : game.players[i].name}</b>
            </div>
          ))}
        </div>
        <div role="status">
          {mine && game.choices.length ? (
            <button className="pn-gold" onClick={() => move(done ? 'begin' : 'roll')}>
              {done ? 'Zum Aufbau' : round > 1 ? 'Erneut würfeln' : 'Würfeln'}
            </button>
          ) : done ? (
            'Gleich geht es los …'
          ) : (
            current + ' ist am Wurf.'
          )}
        </div>
      </div>
    </section>
  );
}
