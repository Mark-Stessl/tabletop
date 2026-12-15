// Stadtgold rulebook, opened from the "Regeln" button in the HUD (same look and behaviour as the
// Farbblitz one: a veil, a card that eases in, Esc / click outside / × to close). Every number comes
// from the running game's settings and board, so house rules and other editions read right.

import { Fragment, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { stadtgold } from '@tabletop/shared';
import { EASE_OUT, XIcon, RULES_CARD, RULES_VEIL } from '../common';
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

/** the headline above the first chapter of each group */
const GROUPS: Record<string, string> = { ziel: 'Grundlagen', kaufen: 'Grundstücke', handel: 'Geschäfte & Karten', bankrott: 'Ende & Bedienung' };

export function SgRules({ game, board, onClose }: Props) {
  const { official: o, house: h } = game.settings;
  // one chapter open at a time: the closed list is the table of contents
  const [open, setOpen] = useState<string | null>('ziel');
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
            {h.freeParkingJackpot ? 'Steuern, Turm-Strafen und Kartenzahlungen an die Bank landen im Topf – wer hier landet, räumt ihn ab. Danach gibt es noch eine Überraschung vom Würstelstand.' : 'Hier ruhst du dich aus, es passiert nichts.'}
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
          <li>Verkauft werden Gebäude nur, wenn du Schulden nicht bar zahlen kannst. Sie bringen den halben Baupreis zurück.</li>
        </ul>
      ),
    },
    {
      id: 'hypothek',
      tag: '§',
      title: 'Hypotheken',
      body: (
        <ul>
          <li>Nur wenn du etwas zahlen musst und das Bargeld nicht reicht, kannst du ein Grundstück belasten und bekommst sofort den Hypothekenwert (den halben Preis). Vorher müssen alle Gebäude seiner Farbgruppe verkauft sein.</li>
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
          <li>Unter „Handel“ bietest du jederzeit Grundstücke, Taler und Freikarten an – außer während einer Versteigerung und nie mit jemandem, der gerade Schulden hat. Der andere nimmt an, lehnt ab oder macht ein Gegenangebot.</li>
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
          <li>In deinem Zug kannst du ein eigenes Grundstück versteigern – wenn es nicht belastet ist und in seiner Farbgruppe keine Gebäude stehen. Mit Schulden geht das nicht.</li>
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
          <li>Kannst du nicht zahlen, beschaffst du erst Geld: Gebäude verkaufen und Hypotheken aufnehmen. Handeln und Versteigern sind dann gesperrt. Danach zahlst du die Schuld.</li>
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
            <b>Von oben</b> <kbd>T</kbd> (auch unter „Ansicht“): das ganze Brett auf einen Blick, frei von allen Bedienfeldern.
          </li>
          <li>
            <b>Freie Kamera</b> <kbd>C</kbd>: rechte Maustaste halten und die Maus bewegen schaut um (wie in der Unreal Engine), links ziehen lenkt, mit der mittleren Taste verschiebt man, <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> fliegen, <kbd>E</kbd>
            <kbd>Q</kbd> hoch und runter, mit gehaltener rechter Taste stellt das Mausrad das Flugtempo ein, sonst gleitet man vor und zurück, <kbd>⇧</kbd> schneller, <kbd>Alt</kbd> langsamer, Doppelklick fliegt hin.
          </li>
          <li>
            Ein Klick auf ein Feld öffnet seine Besitzkarte, <kbd>H</kbd> öffnet deine Hand, <kbd>Esc</kbd> schließt Fenster.
          </li>
        </ul>
      ),
    },
  ];

  return (
    <motion.div className="sg-rules-veil" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="sg-rules"
        role="dialog"
        aria-modal
        aria-label="Spielregeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="relative p-[18px_20px_12px] [border-bottom:1px_solid_rgb(224_174_58_/_0.3)]">
          <button className="icon-btn sg-rules__x absolute top-[12px] right-[12px]" onClick={onClose} aria-label="Schließen">
            <XIcon />
          </button>
          <p className="m-[0] text-[11px] font-[700] [letter-spacing:0.12em] uppercase [color:var(--gold-hi,_#f7d98a)]">Stadtgold · Regeln</p>
          <h2 className="m-[2px_0_0] [font-family:var(--font-display,_inherit)] text-[28px] [line-height:1.1]">Regelbuch</h2>
        </header>
        <div className="sg-rules__body [flex:1] min-h-[0] p-[4px_14px_14px] [overflow-y:auto] [overscroll-behavior:contain] [scrollbar-width:auto] [scrollbar-color:auto]">
          {sections.map((s, i) => {
            const isOpen = open === s.id;
            return (
              <Fragment key={s.id}>
                {GROUPS[s.id] && (
                  <p className="m-[12px_6px_6px] text-[11px] font-[800] [letter-spacing:0.12em] uppercase [color:rgb(247_217_138_/_0.75)]">{GROUPS[s.id]}</p>
                )}
                <motion.section
                  data-section={s.id}
                  className="sg-rules__section mb-[6px] rounded-[12px] [border:1px_solid_rgb(224_174_58_/_0.25)] [background:rgb(255_255_255_/_0.04)] data-[open]:[border-color:var(--gold,_#e0ae3a)] data-[open]:[background:rgb(224_174_58_/_0.08)]"
                  data-open={isOpen || undefined}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 + Math.min(i, 6) * 0.03, duration: 0.25, ease: EASE_OUT }}
                >
                  <h3 className="!m-[0]">
                    <button
                      type="button"
                      className="flex w-full items-center gap-[11px] p-[8px_10px] [border:0] rounded-[12px] [background:transparent] [color:inherit] [font:inherit] text-left cursor-pointer hover:[background:rgb(224_174_58_/_0.12)]"
                      aria-expanded={isOpen}
                      onClick={(e) => {
                        setOpen(isOpen ? null : s.id);
                        const row = e.currentTarget;
                        // once the other chapter has closed, keep this one in view
                        setTimeout(() => row.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 320);
                      }}
                    >
                      <span className="grid [place-items:center] [flex:none] size-[30px] [border:1px_solid_var(--gold,_#e0ae3a)] rounded-[9px] [background:rgb(224_174_58_/_0.12)] text-[15px]" aria-hidden>
                        {s.tag}
                      </span>
                      <span className="[flex:1] min-w-[0]">{s.title}</span>
                      <svg className={`[flex:none] [transition:rotate_0.3s_var(--ease-out)] ${isOpen ? 'rotate-180' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        className="overflow-hidden"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: EASE_OUT }}
                      >
                        <div className="p-[2px_14px_12px]">{s.body}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.section>
              </Fragment>
            );
          })}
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
