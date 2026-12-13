import { Mark } from './Emblems';
import { pecunia as P } from '@tabletop/shared';
import { portrait, guestName } from '../../scene/pecunia/guests';
import { Art } from './Actions';

import { useEffect, useRef } from 'react';
import { printGuest } from '../../scene/pecunia/printGuest';
export function PrintedGuest({ guest }: { guest: P.Guest }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      img = new Image();
    img.onload = () => {
      const c = canvas.getContext('2d')!;
      c.setTransform(2, 0, 0, 2, 0, 0);
      printGuest(c, guest, img);
    };
    img.src = portrait();
    return () => {
      img.onload = null;
    };
  }, [guest.id, guest.time, guest.fee, guest.group]);
  return (
    <canvas
      className="pn-print"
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
  return (
    <aside className="pn-examine pn-brass" role="region" aria-label="Kartendetails">
      <button aria-label="Detail schließen" onClick={close}>
        ×
      </button>
      {guest ? (
        <>
          <PrintedGuest guest={guest} />
          <div className="pn-stats">
            <span>
              <b>
                <Mark name="time" /> {guest.left} / {guest.time}
              </b>
              Runden übrig
            </span>
            <span>
              <b>
                <em aria-hidden="true" className="pn-coin">
                  S
                </em>
                {guest.fee} HS
              </b>
              Auszahlung
            </span>
          </div>
          <p>
            {guest.group === 'Römerin'
              ? 'Zwei Römerinnen dürfen sich einen Platz teilen.'
              : guest.group === 'Bürger'
                ? 'Darf neben allen Gästen sitzen.'
                : 'Senator und Sklave dürfen nicht nebeneinander sitzen.'}
          </p>
        </>
      ) : (
        typeof value === 'string' && (
          <>
            <small>Aktion · {P.tricks[value][2]}×</small>
            <Art kind={value} />
            <h2>{P.tricks[value][0]}</h2>
            <p>{P.tricks[value][1]}</p>
          </>
        )
      )}
    </aside>
  );
}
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
  return (
    <div className="pn-dusk">
      <section className="pn-lobby pn-brass pn-victory" role="dialog" aria-label="Siegerehrung">
        <small>ROMA　✦　TRIVMPHVS</small>
        <svg viewBox="0 0 220 104" width="202" aria-hidden="true">
          <defs>
            <linearGradient id="pnAur">
              <stop stopColor="#bf701d" />
              <stop offset=".47" stopColor="#ffe99b" />
              <stop offset="1" stopColor="#be6919" />
            </linearGradient>
          </defs>
          {[1, -1].map((side) => (
            <g key={side} transform={'translate(110 96) scale(' + side + ' 1)'}>
              <path d="M-9 4 Q75 0 79 -76" stroke="#dcac50" strokeWidth="2" fill="none" />
              {Array.from({ length: 10 }, (_, i) => (
                <g key={i} transform={'rotate(' + -i * 9 + ' 0 -78)'}>
                  <path
                    transform="translate(0 0)"
                    fill="url(#pnAur)"
                    d="M0 0 Q7 -14 22 -13 Q16 -1 0 0 M0 0 Q16 0 22 12 Q7 13 0 0"
                  />
                </g>
              ))}
            </g>
          ))}
          {[0, 1, 2].map((n) => (
            <g key={n} transform={'translate(' + (79 + n * 31) + ' 77)'}>
              {Array.from({ length: [4, 9, 6][n] }, (_, i) => (
                <ellipse key={i} cx="0" cy={-i * 5} rx="19" ry="5.6" fill="url(#pnAur)" stroke="#97440c" />
              ))}
            </g>
          ))}
        </svg>
        <h1>{ranks[0].name} gewinnt!</h1>
        <ol>
          {ranks.map((p) => (
            <li key={p.id}>
              <span>
                {1 + ranks.findIndex((q) => q.coins === p.coins)}.　{p.name}
              </span>
              <b>{p.coins} HS</b>
            </li>
          ))}
        </ol>
        {host ? (
          <button className="pn-gold" onClick={restart}>
            Revanche
          </button>
        ) : (
          <p>Der Host kann die Revanche starten.</p>
        )}{' '}
        <button onClick={leave}>Verlassen</button>
      </section>
    </div>
  );
}
