// Stadtgold rulebook, opened from the "Regeln" button in the HUD (same look and behaviour as the
// Farbblitz one: a veil, a card that eases in, Esc / click outside / × to close). Every number comes
// from the running game's settings and board, so house rules and other editions read right.

import { useRef, type ReactNode } from 'react';
import { motion } from 'motion/react';
import type { stadtgold } from '@tabletop/shared';
import { EASE_OUT, XIcon } from '../common';
import { money } from './sg';

interface Props {
  game: stadtgold.State;
  board: stadtgold.Board;
  onClose: () => void;
}

interface Section {
  id: string;
  tag: string;
  title: string;
  body: ReactNode;
}

export function SgRules({ game, board, onClose }: Props) {
  const { official: o, house: h } = game.settings;
  const scroller = useRef<HTMLDivElement>(null);
  const taxes = board.spaces.filter((s): s is stadtgold.TaxSpace => s.kind === 'tax');
  const station = board.spaces.find((s): s is stadtgold.StationSpace => s.kind === 'station');
  const utility = board.spaces.find((s): s is stadtgold.UtilitySpace => s.kind === 'utility');
  const jailName = 'Turm';
  const restName = board.spaces[board.freeParkingIndex]?.name.de ?? 'Rastplatz';
  const chanceN = board.chance.length;
  const communityN = board.community.length;

  const sections: Section[] = [
    {
      id: 'ziel',
      tag: '★',
      title: 'Ziel des Spiels',
      body: (
        <>
          <p>
            Kaufe Straßen, Bahnhöfe und Werke, baue Häuser und Hotels und kassiere Miete. Wer am Ende als Einziger nicht bankrott ist, gewinnt.
            {h.timeLimitMinutes > 0 && ` Nach ${h.timeLimitMinutes} Minuten endet das Spiel früher: Dann gewinnt das größte Vermögen.`}
          </p>
          <p>
            Jeder startet mit <b>{money(h.startingMoney)}</b>
            {h.startingProperties > 0 && <> und {h.startingProperties} zufällig verteilten Grundstücken</>}.
            {h.rollForStart && ' Zu Beginn würfelt jeder einmal: Der höchste Wurf fängt an, bei Gleichstand würfeln nur die Gleichen nochmal.'}
          </p>
        </>
      ),
    },
    {
      id: 'ablauf',
      tag: '⚄',
      title: 'Spielablauf',
      body: (
        <ul>
          <li>
            <b>Würfeln:</b> Greif die Würfel und wirf sie über den Tisch – oder tipp auf „Würfeln“. Deine Figur zieht die Augensumme vor.
          </li>
          <li>
            <b>Über Start</b> bekommst du <b>{money(o.goSalary)}</b>
            {h.doubleGoOnLanding && <>, landest du genau auf Start sogar <b>{money(o.goSalary * 2)}</b></>}.
          </li>
          <li>
            <b>Pasch</b> (zwei gleiche Augen): Du darfst nochmal würfeln. Beim {o.maxDoubles}. Pasch in Folge geht es sofort in den {jailName}.
          </li>
          <li>
            <b>Zug beenden:</b> Wenn alles erledigt ist, gibst du die Würfel weiter.
            {h.turnTimerSeconds > 0 && ` Für jede Entscheidung hast du ${h.turnTimerSeconds} Sekunden.`}
          </li>
        </ul>
      ),
    },
    {
      id: 'turm',
      tag: '⛓',
      title: `Gefängnis (${jailName})`,
      body: (
        <ul>
          <li>
            In den {jailName} kommst du über das Feld „Ab in den Turm“, über eine Karte oder mit {o.maxDoubles} Paschen in Folge. Über Start gibt es dabei kein Geld.
          </li>
          <li>
            <b>Raus</b> kommst du, indem du <b>{money(o.jailFine)}</b> zahlst, eine Freikarte einsetzt oder einen Pasch würfelst (dann ziehst du gleich los, aber ohne Extrawurf).
          </li>
          <li>Nach {o.maxJailTurns} Fehlversuchen musst du zahlen und ziehst mit diesem Wurf.</li>
          {(h.noRentInJail || h.noBuildInJail) && (
            <li>
              Solange du sitzt,
              {h.noRentInJail && ' kassierst du keine Miete'}
              {h.noRentInJail && h.noBuildInJail && ' und'}
              {h.noBuildInJail && ' darfst du nicht bauen'}.
            </li>
          )}
          <li>Landest du normal auf dem Feld, bist du nur zu Besuch.</li>
        </ul>
      ),
    },
    {
      id: 'kaufen',
      tag: '⌂',
      title: 'Grundstücke kaufen',
      body: (
        <>
          <p>Landest du auf einer freien Straße, einem Bahnhof oder einem Werk, kannst du es zum aufgedruckten Preis kaufen – oder ablehnen.</p>
          <p className="m-[6px_0_0] p-[8px_10px] [border-left:3px_solid_var(--gold,_#e0ae3a)] rounded-[6px] [background:rgb(224_174_58_/_0.1)]">
            Ein abgelehntes Grundstück bleibt bei der Bank. Es gibt <b>keine automatische Versteigerung</b>: Wer als Nächstes dort landet, darf es kaufen.
          </p>
        </>
      ),
    },
    {
      id: 'miete',
      tag: '%',
      title: 'Miete und Straßengruppen',
      body: (
        <ul>
          <li>Landet jemand auf deinem Grundstück, zahlt er dir Miete – die Besitzkarte (Feld anklicken) zeigt alle Beträge.</li>
          <li>
            <b>Ganze Farbgruppe:</b> Gehören dir alle Straßen einer Farbe, verdoppelt sich die Grundmiete der unbebauten Straßen.
          </li>
          {station && (
            <li>
              <b>Bahnhöfe:</b> {station.rent.map((r) => money(r)).join(' / ')} – je nachdem, ob dir 1, 2, 3 oder 4 gehören.
            </li>
          )}
          {utility && (
            <li>
              <b>Werke:</b> das {utility.multipliers[0]}-Fache der Augensumme, mit beiden Werken das {utility.multipliers[1]}-Fache.
            </li>
          )}
          <li>Belastete Grundstücke (Hypothek) bringen keine Miete.</li>
          {taxes.length > 0 && (
            <li>
              <b>Steuern:</b> {taxes.map((t) => `${t.name.de} ${money(t.amount)}`).join(', ')}.
            </li>
          )}
          <li>
            <b>{restName}:</b>{' '}
            {h.freeParkingJackpot ? 'Steuern, Turm-Strafen und Kartenzahlungen an die Bank landen im Topf – wer hier landet, räumt ihn ab.' : 'Hier ruhst du dich aus, es passiert nichts.'}
          </li>
        </ul>
      ),
    },
    {
      id: 'bauen',
      tag: '▲',
      title: 'Häuser und Hotels',
      body: (
        <ul>
          <li>Bauen darfst du in deinem Zug, sobald dir eine ganze Farbgruppe gehört und keine Straße davon belastet ist. Die Baukosten stehen auf der Besitzkarte.</li>
          <li>
            Bis zu <b>4 Häuser</b> pro Straße, dann wird daraus <b>1 Hotel</b>.
            {h.freeBuilding ? ' Du baust in beliebiger Reihenfolge.' : ' Gebaut und verkauft wird gleichmäßig über die Gruppe.'}
          </li>
          <li>
            Jeder hat einen <b>eigenen Vorrat</b> von {o.houseSupply} Häusern und {o.hotelSupply} Hotels. Ein Hotel gibt seine 4 Häuser in deinen Vorrat zurück.
          </li>
          <li>Verkaufte Gebäude bringen den halben Baupreis zurück.</li>
        </ul>
      ),
    },
    {
      id: 'hypothek',
      tag: '§',
      title: 'Hypotheken',
      body: (
        <ul>
          <li>Brauchst du Geld, kannst du ein Grundstück belasten und bekommst sofort den Hypothekenwert (den halben Preis). Vorher müssen alle Gebäude seiner Farbgruppe verkauft sein.</li>
          <li>
            Auslösen kostet den Hypothekenwert plus <b>{o.mortgageInterestPercent} % Zinsen</b>.
          </li>
        </ul>
      ),
    },
    {
      id: 'handel',
      tag: '⇄',
      title: 'Handel',
      body: (
        <ul>
          <li>Unter „Handel“ bietest du jederzeit Grundstücke, Taler und Freikarten an – außer während einer Versteigerung. Der andere nimmt an, lehnt ab oder macht ein Gegenangebot.</li>
          <li>Straßen einer Farbgruppe mit Gebäuden lassen sich erst handeln, wenn die Gebäude verkauft sind.</li>
          <li>
            Wer ein belastetes Grundstück bekommt, zahlt sofort {o.mortgageInterestPercent} % Zinsen und darf die Hypothek gleich mit auslösen.
          </li>
        </ul>
      ),
    },
    {
      id: 'versteigern',
      tag: '⚖',
      title: 'Versteigern',
      body: (
        <ul>
          <li>In deinem Zug kannst du ein eigenes Grundstück versteigern – wenn es nicht belastet ist und in seiner Farbgruppe keine Gebäude stehen.</li>
          <li>
            Alle anderen bieten, du selbst bietest nicht mit.
            {h.auctionSeconds > 0 && ` Jede Bietrunde läuft ${h.auctionSeconds} Sekunden, jedes Gebot startet die Uhr neu.`} Wer nicht mehr überbieten kann oder will, steigt aus.
          </li>
          <li>
            Das höchste Gebot gewinnt, <b>das Geld geht an dich</b>. Bietet niemand, behältst du das Grundstück. Danach geht dein Zug weiter.
          </li>
        </ul>
      ),
    },
    {
      id: 'karten',
      tag: '?',
      title: 'Zufalls- und Gemeinschaftskarten',
      body: (
        <ul>
          <li>
            Landest du auf „Zufall“ ({chanceN} Karten) oder „Gemeinschaft“ ({communityN} Karten), gleitet die Kamera in die Ansicht von oben: Klick auf den Stapel und zieh deine Karte.
          </li>
          <li>Die Karte wirkt sofort: Geld bekommen oder zahlen, auf ein Feld vorrücken, in den {jailName} oder Reparaturen je Haus und Hotel.</li>
          <li>„Nächster Bahnhof“ kostet die doppelte Miete, „Nächstes Werk“ das Zehnfache eines neuen Wurfs.</li>
          <li>Freikarten für den {jailName} behältst du, bis du sie brauchst – oder du handelst sie.</li>
        </ul>
      ),
    },
    {
      id: 'bankrott',
      tag: '✕',
      title: 'Bankrott und Spielende',
      body: (
        <ul>
          <li>Kannst du nicht zahlen, beschaffst du erst Geld: Gebäude verkaufen, Hypotheken aufnehmen, handeln oder versteigern. Dann zahlst du die Schuld.</li>
          <li>
            Geht das nicht, bist du <b>bankrott</b>. Schuldest du einem Spieler, bekommt er dein Geld, deine Grundstücke (Hypotheken bleiben, er zahlt die Zinsen) und Freikarten; deine Gebäude kauft die Bank zum halben Preis. Schuldest du der Bank, geht alles an die Bank zurück.
          </li>
          <li>
            Das Spiel endet, wenn nur noch einer übrig ist{h.timeLimitMinutes > 0 && ` – oder nach ${h.timeLimitMinutes} Minuten: Dann zählt das Vermögen aus Geld, Grundstücken und Gebäuden`}.
          </li>
        </ul>
      ),
    },
    {
      id: 'kamera',
      tag: '◎',
      title: 'Kamera und Bedienung',
      body: (
        <ul>
          <li>
            <b>Folgen:</b> Die Kamera bleibt bei der Figur, die am Zug ist. Unter „Ansicht“ kannst du sie auch auf eine bestimmte Figur setzen.
          </li>
          <li>
            <b>Von oben</b> <kbd>T</kbd>: das ganze Brett auf einen Blick, frei von allen Bedienfeldern.
          </li>
          <li>
            <b>Freie Kamera</b> <kbd>C</kbd>: Maus ziehen schaut um, rechts ziehen verschiebt, <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> fliegen, <kbd>E</kbd>
            <kbd>Q</kbd> hoch und runter, das Mausrad gleitet, <kbd>⇧</kbd> schneller, <kbd>Alt</kbd> langsamer, Doppelklick fliegt hin.
          </li>
          <li>
            Ein Klick auf ein Feld öffnet seine Besitzkarte, <kbd>H</kbd> öffnet deine Hand, <kbd>Esc</kbd> schließt Fenster.
          </li>
        </ul>
      ),
    },
  ];

  const jump = (id: string) => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-section="${id}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <motion.div className="sg-rules-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="sg-rules"
        role="dialog"
        aria-modal
        aria-label="Spielregeln"
        initial={{ y: 18, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 10, scale: 0.97 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="relative p-[18px_20px_12px] [border-bottom:1px_solid_rgb(224_174_58_/_0.3)]">
          <button className="icon-btn sg-rules__x absolute top-[12px] right-[12px]" onClick={onClose} aria-label="Schließen">
            <XIcon />
          </button>
          <p className="m-[0] text-[11px] font-[700] [letter-spacing:0.12em] uppercase [color:var(--gold-hi,_#f7d98a)]">Stadtgold · Regeln</p>
          <h2 className="m-[2px_0_10px] [font-family:var(--font-display,_inherit)] text-[28px] [line-height:1.1]">Regelbuch</h2>
          <nav className="sg-rules__toc flex flex-wrap gap-[6px]" aria-label="Abschnitte">
            {sections.map((s) => (
              <button key={s.id} type="button" onClick={() => jump(s.id)}>
                {s.title}
              </button>
            ))}
          </nav>
        </header>
        <div ref={scroller} className="sg-rules__body [flex:1] min-h-[0] p-[6px_20px_14px] [overflow-y:auto] [overscroll-behavior:contain] [scrollbar-width:auto] [scrollbar-color:auto]">
          {sections.map((s, i) => (
            <motion.section
              key={s.id}
              data-section={s.id}
              className="sg-rules__section"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 + Math.min(i, 6) * 0.03, duration: 0.25, ease: EASE_OUT }}
            >
              <span className="grid [place-items:center] w-[34px] h-[34px] [border:1px_solid_var(--gold,_#e0ae3a)] rounded-[10px] [background:rgb(224_174_58_/_0.12)] [color:var(--gold-hi,_#f7d98a)] text-[17px] max-[640px]:w-[28px] max-[640px]:h-[28px]" aria-hidden>
                {s.tag}
              </span>
              <div>
                <h3>{s.title}</h3>
                {s.body}
              </div>
            </motion.section>
          ))}
        </div>
        <footer className="flex justify-end p-[10px_16px_14px] [border-top:1px_solid_rgb(224_174_58_/_0.3)]">
          <button className="btn btn--primary sg-rules__go" onClick={onClose} autoFocus>
            Weiterspielen
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
}
