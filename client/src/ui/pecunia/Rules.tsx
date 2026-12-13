import { useState } from 'react';
import { PrintedGuest } from './Details';
import { Art } from './Actions';
import { pecunia as P } from '@tabletop/shared';
const chapters = ['Schnellstart', 'Aufbau', 'Dein Zug', 'Sitzordnung', 'Aktionen', 'Spielende'];
const nums = ['I', 'II', 'III', 'IV', 'V', 'VI'];
export function Rules() {
  const [page, go] = useState(0);
  return (
    <section className="pn-codex">
      <header>
        <small>PECUNIA NON OLET</small>
        <h2>Regelbuch</h2>
      </header>
      <nav aria-label="Kapitel">
        {chapters.map((name, i) => (
          <button
            key={name}
            aria-current={page === i ? 'page' : undefined}
            onClick={(e) => {
              go(i);
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }}
          >
            <i>{nums[i]}</i>
            {name}
          </button>
        ))}
      </nav>
      <article key={page} tabIndex={0} aria-label={chapters[page]}>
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
                'Entferne bei jedem sitzenden Gast einen roten Marker.',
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
            <div className="pn-lesson">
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
            <h3>Bedienung</h3>
            <p>
              Klicke auf eine Karte, um sie anzusehen. Wähle dann ihr Ziel oder bestätige die Aktion. Mit Esc
              schließt du die aktuelle Ansicht. T wechselt die Perspektive, R setzt die Kamera zurück.
            </p>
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
              Ein Klick auf „Rundenmarker entfernen“ erledigt die ersten beiden Schritte. Wenn niemand Platz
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
              Das Ausspielen von Aktionskarten darf nur im eigenen Zug erfolgen. Der Zugspieler entscheidet,
              wie viele Aktionskarten er ausspielt und zu welchem Zeitpunkt in seinem Zug. So könnte er etwa
              eine Aktionskarte ausspielen, dann seinen eigentlichen Spielzug beginnen (Rundenmarker
              entfernen), 2 weitere Aktionskarten ausspielen, seinen eigentlichen Spielzug fortsetzen, usw.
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
              <div key={k} className="pn-entry">
                <Art kind={k} />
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
      </article>
      <footer>
        <button disabled={!page} onClick={() => go(page - 1)}>
          ← Zurück
        </button>
        <span>{page + 1} / 6</span>
        <button disabled={page === 5} onClick={() => go(page + 1)}>
          Weiter →
        </button>
      </footer>
    </section>
  );
}
