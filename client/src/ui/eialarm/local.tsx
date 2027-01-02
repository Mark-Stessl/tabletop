import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { crocodoc as rules, stadtgold, CR_SEAT_COLORS, type CrSeat } from '@tabletop/shared';
import Game from './Game';
import '../tailwind.css';
const rng = stadtgold.createRng(crypto.getRandomValues(new Uint32Array(1))[0]);
function seat(i: number, bot = false): CrSeat {
  return {
    id: String(i),
    name: bot ? ['Lotta', 'Bert', 'Mia', 'Otto', 'Flo', 'Emil'][i] : 'Spieler ' + (i + 1),
    isBot: bot,
    connected: true,
    color: CR_SEAT_COLORS[i],
  };
}
function Local() {
  const [seats, setSeats] = useState([seat(0), seat(1, true)]);
  const [match, update] = useState<{ state: rules.State; events: rules.GameEvent[] } | null>(null);
  const game = match?.state;
  const cur = game?.players[game.current];
  const bot = seats.find((s) => s.id === cur?.id)?.isBot;
  function act(action: rules.Action) {
    if (!game || !cur) return;
    const result = rules.applyAction(game, cur.id, action, rng);
    if (!rules.isError(result)) update(result);
  }
  useEffect(() => {
    if (!game || !bot || game.winner) return;
    const event = match?.events.find((e) => e.type === 'pressed');
    const id = setTimeout(
      () => {
        const a = rules.botAction(game, rng);
        if (a) act(a);
      },
      1250 + (event ? rules.eggDuration(event.bite) : 0),
    );
    return () => clearTimeout(id);
  }, [game, bot]);
  function add(isBot: boolean) {
    const n = CR_SEAT_COLORS.findIndex((_, i) => !seats.some((s) => s.id === String(i)));
    if (n >= 0) setSeats([...seats, seat(n, isBot)]);
  }
  return (
    <Game
      seats={seats}
      game={game ? rules.viewFor(game) : null}
      events={match?.events ?? []}
      myId={bot ? null : (cur?.id ?? '0')}
      host
      add={() => add(true)}
      human={() => add(false)}
      remove={(id) => setSeats(seats.filter((s) => s.id !== id))}
      start={() => update({ state: rules.createGame(seats, rng, true), events: [] })}
      leave={() => {
        if (match) update(null);
        else setSeats([seat(0)]);
      }}
      send={act}
    />
  );
}
createRoot(document.getElementById('nest')!).render(<Local />);
