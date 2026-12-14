import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PrintedGuest } from './Details';
import { Art } from './Actions';
import { pecunia as P } from '@tabletop/shared';
import { BTN, CHISEL, LABEL } from './marble';
export const chapters = ['Schnellstart', 'Aufbau', 'Dein Zug', 'Sitzordnung', 'Aktionen', 'Spielende', 'Steuerung', 'Kartenliste'];
const nums = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
export function Rules({ start = 0 }: { start?: number }) {
  const [[page, dir], set] = useState([start, 1]);
  const go = (next: number) => set([next, next > page ? 1 : -1]);
  return (
    <section className="flex min-h-0 flex-1 flex-col gap-[12px]">
      <header className="text-center">
        <small className={LABEL}>Pecunia non olet</small>
        <h2 className={`![margin:4px_0_0] !text-[26px] ${CHISEL}`}>Regelbuch</h2>
      </header>
      <nav aria-label="Kapitel" className="flex flex-none flex-wrap justify-center gap-[8px] p-[2px_2px_12px] [border-bottom:1px_solid_#c99a63]">
        {chapters.map((name, i) => (
          <button
            key={name}
            aria-current={page === i ? 'page' : undefined}
            className="flex flex-none items-center gap-[6px] rounded-[999px] px-[18px] py-[11px] max-[560px]:px-[12px] max-[560px]:py-[9px] [border:1px_solid_#c99a63] [background:#fbeccb] ![color:#6e2a14] ![font:700_15px/1_var(--font-sans)] max-[560px]:![font-size:13px] whitespace-nowrap cursor-pointer [transition:background_0.15s_ease] hover:[background:#f0d6a4] relative isolate [transition:color_0.3s_ease,translate_0.2s_ease] hover:[translate:0_-2px] active:[translate:0_1px] aria-[current=page]:![color:#ffefc9] aria-[current=page]:[border-color:#c07a28]"
            onClick={(e) => {
              go(i);
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }}
          >
            {page === i && (
              <motion.span layoutId="pn-tab" className="absolute inset-0 z-[-1] rounded-[999px] [background:#8c2a1b]" transition={{ type: 'spring', duration: 0.5, bounce: 0.22 }} />
            )}
            <i className="not-italic opacity-60">{nums[i]}</i>
            {name}
          </button>
        ))}
      </nav>
      <AnimatePresence mode="wait" initial={false} custom={dir}>
      <motion.article
        key={page}
        custom={dir}
        variants={{
          enter: (d: number) => ({ opacity: 0, x: d * 60, scale: 0.98 }),
          here: { opacity: 1, x: 0, scale: 1 },
          leave: (d: number) => ({ opacity: 0, x: d * -60, scale: 0.98 }),
        }}
        initial="enter"
        animate="here"
        exit="leave"
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        tabIndex={0}
        aria-label={chapters[page]}
        className="min-h-0 flex-1 overflow-y-auto pr-[10px] pb-[6px] text-left text-[14.5px] leading-[1.6] [scrollbar-width:thin] [scrollbar-color:#c07a28_transparent] [&_h3]:![margin:14px_0_6px] [&_h3]:!text-[17px] [&_h3]:[color:#8c2a1b] [&_h3]:[font-family:'Palatino_Linotype',Palatino,Georgia,serif] [&_p]:![margin:0_0_10px] [&_aside]:my-[10px] [&_aside]:rounded-[8px] [&_aside]:p-[10px_14px] [&_aside]:[background:#f0d6a4] [&_aside]:[border-left:3px_solid_#c07a28] [&_ol]:!m-0 [&_ol]:list-none [&_ol]:!p-0 [&_li]:mb-[8px] [&_li]:flex [&_li]:gap-[10px] [&_li>b]:grid [&_li>b]:size-[24px] [&_li>b]:flex-none [&_li>b]:place-items-center [&_li>b]:rounded-full [&_li>b]:text-[11px] [&_li>b]:[background:#8c2a1b] [&_li>b]:[color:#ffefc9]"
      >
        {page === 0 && (
          <>
            <h3>So spielst du deine erste Runde</h3>
            <p>
              Würfelt reihum. Wer die höchste Zahl würfelt, beginnt. Bei Gleichstand würfeln nur die Führenden
              erneut.
            </p>
            <p>
              Setze deine beiden Startgäste links und rechts. Die Mitte bleibt frei. Die Warteschlange beginnt
              ganz links.
            </p>
            <ol>
              {[
                'Zu Beginn deines Zugs wird bei jedem sitzenden Gast automatisch ein roter Marker entfernt.',
                'Gäste ohne Marker zahlen automatisch und verlassen ihre Plätze.',
                'Setze den ersten Wartenden auf einen freien, erlaubten Platz. Wiederhole das, solange es geht.',
                'Ziehe eine Aktionskarte. Damit endet dein Zug.',
              ].map((t, i) => (
                <li key={i}>
                  <b>{nums[i]}</b>
                  {t}
                </li>
              ))}
            </ol>
            <aside>
              Beispiel　Ein Gast mit zwei Markern und drei Sesterzen zahlt nach deinem zweiten Marker-Schritt.
              Du kannst den freien Platz direkt neu besetzen.
            </aside>
            <div className="my-[14px] flex items-center gap-[16px] max-[520px]:flex-col [&>canvas]:w-[130px]">
              <PrintedGuest guest={{ id: 0, group: 'Senator', time: 2, left: 2, fee: 3 }} />
              <div>
                <h3>Eine Karte lesen</h3>
                <p>
                  <b>Rot links</b> zeigt die Dauer beim Hinsetzen. Die roten Steine auf dem Tisch zählen die
                  verbleibenden Runden.
                </p>
                <p>
                  <b>Gold rechts</b> zeigt die Auszahlung beim Verlassen der Latrine.
                </p>
              </div>
            </div>
          </>
        )}
        {page === 1 && (
          <>
            <h3>Hintergrund und Ziel des Spiels</h3>
            <p>
              Römische Kaiser und ihre Steuerbeamten waren stets sehr einfallsreich – vor allem wenn es um das
              Auffüllen der chronisch leeren Staatskassen ging. Kaiser Vespasian erhob schließlich sogar
              Steuern auf die römischen Bedürfnisanstalten und rechtfertigte dies gegenüber seinem Sohn Drusus
              mit den Worten „Pecunia non olet – Geld stinkt nicht!“
            </p>
            <p>
              Die Spieler versuchen als Betreiber öffentlicher Latrinen im alten Rom die meisten Sesterzen zu
              erwirtschaften. Dazu gilt es, zahlungskräftige Kunden auf die eigene Latrine zu locken, während
              der Konkurrenz nur die weniger großzügigen Römer überlassen werden. Doch nicht nur die Bezahlung
              ist für einen geschäftstüchtigen römischen Latrinenbetreiber von Bedeutung, sondern auch die
              Verweildauer seiner Kunden auf der Latrine...
            </p>

            <h3>Spielmaterial</h3>
            <p>
              1 Spielanleitung, 6 Latrinen, 70 Römerkarten (15 Senatoren, 20 Bürger, 20 Sklaven, 15
              Römerinnen), 40 Aktionskarten, 60 Rundenmarker, 18 Münzen (5 Sesterzen), 25 Münzen (1 Sesterze).
            </p>

            <h3>Vorbereitungen</h3>
            <p>
              Jeder Spieler legt eine Latrine mit jeweils 3 Latrinenplätzen vor sich ab. Die 70 Römerkarten
              werden gemischt und als verdeckter Nachziehstapel bereitgelegt. Jeder Spieler zieht 2
              Römerkarten von diesem Stapel und legt eine Karte auf den linken Latrinenplatz und eine Karte
              auf den rechten Latrinenplatz über seiner Latrine.
            </p>
            <p>
              Alle Spieler legen so viele Rundenmarker vom Vorrat auf ihre Römerkarten wie die Zahl links oben
              auf den Karten vorgibt.
            </p>
            <p>
              Jeder Spieler zieht 5 Römerkarten vom Nachziehstapel und legt diese in der gezogenen Reihenfolge
              offen in einer Reihe unter seiner Latrine ab. Die zuerst gezogene Römerkarte wird an die
              Markierung an der linken Ecke der Latrine gelegt. Dies ist der Anfang der Warteschlange.
            </p>
            <p>
              Die 40 Aktionskarten werden ebenfalls gemischt und als verdeckter Nachziehstapel bereitgelegt.
              Jeder Spieler zieht 2 Aktionskarten und nimmt diese auf die Hand. Der höchste Würfelwurf
              bestimmt den Startspieler. Bei Gleichstand würfeln nur die Führenden erneut.
            </p>
          </>
        )}
        {page === 2 && (
          <>
            <h3>Spielablauf</h3>
            <p>
              Der Startspieler beginnt, dann sind die Spieler im Uhrzeigersinn nacheinander am Zug. Wer am Zug
              ist (der sogenannte Zugspieler), geht nach folgendem Spielablauf vor.
            </p>

            <aside>
              Die ersten beiden Schritte laufen zu Beginn deines Zugs automatisch ab. Wenn niemand Platz
              nehmen kann, kannst du noch Aktionskarten spielen. Erst „Karte ziehen &amp; Zug beenden“ gibt
              den Zug weiter.
            </aside>
            <h3>1. Rundenmarker entfernen</h3>
            <p>
              Der Zugspieler nimmt einen Rundenmarker von jeder Römerkarte in seiner Latrine und legt diese
              zum Vorrat zurück. Die Rundenmarker zeigen die Runden, die ein Römer noch auf der Latrine sitzen
              muss. Die Zahl oben links auf den Römerkarten gibt an, wie viele Rundenmarker zunächst auf der
              Karte abzulegen sind. Pro Runde wird dann ein Rundenmarker entfernt.
            </p>

            <h3>2. Sesterzen kassieren</h3>
            <p>
              Liegen auf einer Römerkarte keine Rundenmarker mehr, so kassiert der Zugspieler die auf der
              Römerkarte rechts oben angegebene Anzahl Sesterzen. Die Anzahl und der Wert der eigenen Münzen
              muss immer für alle Spieler erkennbar sein.
            </p>
            <p>
              Römer ohne Rundenmarker verlassen die Latrine und werden direkt nach dem Kassieren der Sesterzen
              aus der Latrine entfernt. Entfernte Römerkarten werden in einem offenen Ablagestapel gesammelt.
            </p>

            <h3>3. Latrinen neu besetzen</h3>
            <p>
              Der Zugspieler muss freigewordene Latrinenplätze mit Römerkarten neu besetzen. Er nimmt die
              Römerkarte vom Anfang seiner eigenen Warteschlange und legt sie auf einen freien Platz in seiner
              Latrine. Auf diese Römerkarte wird die links oben angegebene Anzahl an Rundenmarkern gelegt. Mit
              bestimmten Aktionskarten kann auf die Reihenfolge der Römerkarten in den Warteschlangen der
              Spieler eingewirkt werden.
            </p>
            <aside>
              Die Ausnahmen für Senatoren, Sklaven und Römerinnen findest du im Kapitel „Sitzordnung“.
            </aside>
            <h3>4. Aktionskarte ziehen</h3>
            <p>
              Der Zugspieler zieht eine Aktionskarte vom Nachziehstapel und nimmt sie zu seinen Handkarten.
              Damit ist sein Zug beendet.
            </p>
          </>
        )}
        {page === 3 && (
          <>
            <h3>Ergänzen der Warteschlange</h3>
            <p>
              Sind alle Römerkarten aus der Warteschlange eines Spielers aufgebraucht, so zieht dieser Spieler
              sofort (auch außerhalb seines Zuges) 5 neue Römerkarten vom Nachziehstapel und legt diese offen
              in der gezogenen Reihenfolge als seine neue Warteschlange aus. Ist der Nachziehstapel der
              Römerkarten aufgebraucht, wird der Ablagestapel gemischt und als neuer verdeckter Nachziehstapel
              verwendet. Im Laufe des Spiels kann eine Warteschlange auch aus mehr als 5 Römerkarten bestehen.
            </p>
            <h3>Wer darf neben wem sitzen?</h3>
            <p>
              Senatoren wollen nicht neben Sklaven sitzen. Es darf also in einer Latrine keine Römerkarte mit
              einem Senator neben einer Römerkarte mit einem Sklaven liegen. Aktionskarten Villa Dixius
              bleiben für diese Regel außer Betracht.
            </p>
            <p>
              Frauen dürfen zu zweit auf einen Latrinenplatz gesetzt werden. Der Zugspieler kann also einen
              freien Platz mit zwei Römerinnen gleichzeitig neu belegen oder zu einer schon vorhandenen
              Römerin eine weitere Römerin aus der Warteschlange hinzusetzen. Die beiden Karten werden
              übereinander gelegt.
            </p>
            <p>
              Grundsätzlich muss der Zugspieler alle freien Plätze in seiner Latrine neu besetzen. Nur durch
              die Tatsache, dass Senatoren nicht neben Sklaven sitzen wollen, können Plätze frei bleiben. Der
              Zugspieler ist nicht verpflichtet, Aktionskarten auszuspielen, um einen Latrinenplatz besetzen
              zu können.
            </p>
            <p>
              Beispiel – Der Latrinenplatz in der Mitte ist frei (geworden) und muss neu besetzt werden. Das
              Verwenden der ersten Römerkarte in der Warteschlange ist aber nicht zulässig. Es handelt sich um
              einen Sklaven, der nicht neben den Senator (linker Latrinenplatz) gelegt werden darf. Der
              Zugspieler kann entweder diesen Platz unbesetzt lassen (was von Vorteil sein kann) oder mittels
              einer Aktionskarte eine andere, passende Römerkarte nach vorne in die Warteschlange bringen (was
              er aber nicht muss).
            </p>
          </>
        )}
        {page === 4 && (
          <>
            <h3>Ausspielen von Aktionskarten</h3>
            <p>
              Jeder Spieler darf beliebig viele Aktionskarten auf der Hand halten. Die Zahl rechts unten auf
              den Aktionskarten gibt an, wie oft die jeweilige Karte im Spiel vorhanden ist.
            </p>
            <p>
              Nach dem automatischen Zugbeginn kannst du beliebig viele Aktionskarten spielen, auch zwischen
              zwei Platzierungen. Erst wenn du eine Karte ziehst, endet dein Zug.
            </p>
            <p>
              Ausgespielte Aktionskarten werden in einem offenen Ablagestapel gesammelt. Ist der
              Nachziehstapel der Aktionskarten aufgebraucht, wird der Ablagestapel gemischt und als neuer
              verdeckter Nachziehstapel verwendet.
            </p>

            <aside>
              <b>Latrinenwechsel</b>
              <br />
              Klicke zuerst auf einen Wartenden. Wähle im Banner eine andere Schlange, um dorthin zu schauen.
              Klicke dann auf einen gold markierten Wartenden. Die beiden tauschen sofort ihre Plätze.
              Sitzende Gäste bleiben, wo sie sind. Esc bricht die Auswahl ab.
            </aside>
            <h3>Aktionskarten dieser Ausgabe</h3>
            {(Object.keys(P.tricks) as P.Trick[]).map((k) => (
              <div key={k} className="mb-[12px] flex items-center gap-[14px]">
                <Art kind={k} className="w-[64px]" />
                <div>
                  <b>
                    {P.tricks[k][2]} × {P.tricks[k][0]}
                  </b>
                  <br />
                  {P.tricks[k][1]}
                </div>
              </div>
            ))}
            <p>
              Pro Latrine ist eine Villa gleichzeitig möglich. Ist der gesamte Aktionsstapel auf den Händen
              verteilt, endet der Zug ohne Nachziehen.
            </p>
          </>
        )}
        {page === 5 && (
          <>
            <h3>Spielende</h3>
            <p>
              Das Spiel gewinnt, wer als erster eine vorher festgelegte Anzahl an Sesterzen erwirtschaftet
              hat. Empfehlenswert sind bei 2 Spielern 30 Sesterzen, bei 3 Spielern 25 Sesterzen und bei 4 bis
              6 Spielern 20 Sesterzen.
            </p>
          </>
        )}
        {page === 6 && (
          <>
            <h3>Steuerung</h3>
            <p>
              Klicke auf eine Karte, um sie anzusehen. Wähle dann ihr Ziel oder bestätige die Aktion.
            </p>
            <ul className="!m-0 grid list-none gap-[8px] !p-0">
              {[
                ['Rechte Maustaste ziehen', 'Umschauen (am Handy mit dem Finger)'],
                ['Mausrad', 'Zoomen'],
                ['T', 'Draufsicht ein und aus'],
                ['R oder Leertaste', 'Zurück auf deinen Platz'],
                ['Esc', 'Auswahl abbrechen'],
              ].map(([key, does]) => (
                <li key={key} className="!m-0 items-center">
                  <kbd className="min-w-[170px] rounded-[7px] px-[10px] py-[5px] text-center [font:700_12.5px/1.2_var(--font-sans)] [background:#fbeccb] [box-shadow:inset_0_0_0_1px_#c99a63,0_3px_0_#c99a63] max-[560px]:min-w-[120px]">
                    {key}
                  </kbd>
                  <span>{does}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {page === 7 && (
          <>
            <h3>Gäste · 70 Karten</h3>
            {P.guestKinds.map((kinds) => (
              <div key={kinds[0]!.group} className="mb-[14px]">
                <p>
                  <b>{kinds[0]!.group}</b> · {kinds.reduce((n, k) => n + k.count, 0)} Karten
                </p>
                <div className="grid grid-cols-5 gap-[8px] max-[560px]:grid-cols-3">
                  {kinds.map((g) => (
                    <figure key={g.id} className="m-0 grid justify-items-center gap-[4px]">
                      <PrintedGuest guest={g} />
                      <figcaption className="[font:800_12px/1_var(--font-sans)] [color:#8c2a1b]">{g.count}×</figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ))}
            <h3>Aktionen · 40 Karten</h3>
            <div className="grid grid-cols-2 gap-[10px] max-[560px]:grid-cols-1">
              {(Object.keys(P.tricks) as P.Trick[]).map((k) => (
                <figure key={k} className="m-0 grid justify-items-center gap-[6px] rounded-[10px] p-[10px] text-center [background:#fbeccb] [box-shadow:inset_0_0_0_1px_#8c2a1b,inset_0_0_0_4px_#f2be76]">
                  <Art kind={k} className="w-[110px]" />
                  <b className="[color:#8c2a1b]">
                    {P.tricks[k][2]}× {P.tricks[k][0]}
                  </b>
                  <figcaption className="text-[12.5px] leading-[1.4]">{P.tricks[k][1]}</figcaption>
                </figure>
              ))}
            </div>
          </>
        )}
      </motion.article>
      </AnimatePresence>
      <footer className="flex flex-none items-center justify-between">
        <button className={BTN} disabled={!page} onClick={() => go(page - 1)}>
          ← Zurück
        </button>
        <span>{page + 1} / {chapters.length}</span>
        <button className={BTN} disabled={page === chapters.length - 1} onClick={() => go(page + 1)}>
          Weiter →
        </button>
      </footer>
    </section>
  );
}
