import { Art } from './Actions';
import { pecunia as P } from '@tabletop/shared';
export function Rules() {
  return (
    <>
      <h2>Geld stinkt nicht!</h2>
      <h3>Hintergrund und Ziel des Spiels</h3>
      <p>
        Römische Kaiser und ihre Steuerbeamten waren stets sehr einfallsreich – vor allem wenn es um das
        Auffüllen der chronisch leeren Staatskassen ging. Kaiser Vespasian erhob schließlich sogar Steuern auf
        die römischen Bedürfnisanstalten und rechtfertigte dies gegenüber seinem Sohn Drusus mit den Worten
        „Pecunia non olet – Geld stinkt nicht!“
      </p>
      <p>
        Die Spieler versuchen als Betreiber öffentlicher Latrinen im alten Rom die meisten Sesterzen zu
        erwirtschaften. Dazu gilt es, zahlungskräftige Kunden auf die eigene Latrine zu locken, während der
        Konkurrenz nur die weniger großzügigen Römer überlassen werden. Doch nicht nur die Bezahlung ist für
        einen geschäftstüchtigen römischen Latrinenbetreiber von Bedeutung, sondern auch die Verweildauer
        seiner Kunden auf der Latrine...
      </p>
      <h3>Spielmaterial</h3>
      <p>
        1 Spielanleitung, 6 Latrinen, 70 Römerkarten (15 Senatoren, 20 Bürger, 20 Sklaven, 15 Römerinnen), 40
        Aktionskarten, 60 Rundenmarker, 18 Münzen (5 Sesterzen), 25 Münzen (1 Sesterze).
      </p>
      <h3>Vorbereitungen</h3>
      <p>
        Jeder Spieler legt eine Latrine mit jeweils 3 Latrinenplätzen vor sich ab. Die 70 Römerkarten werden
        gemischt und als verdeckter Nachziehstapel bereitgelegt. Jeder Spieler zieht 2 Römerkarten von diesem
        Stapel und legt eine Karte auf den linken Latrinenplatz und eine Karte auf den rechten Latrinenplatz
        über seiner Latrine.
      </p>
      <p>
        Alle Spieler legen so viele Rundenmarker vom Vorrat auf ihre Römerkarten wie die Zahl links oben auf
        den Karten vorgibt.
      </p>
      <p>
        Jeder Spieler zieht 5 Römerkarten vom Nachziehstapel und legt diese in der gezogenen Reihenfolge offen
        in einer Reihe unter seiner Latrine ab. Die zuerst gezogene Römerkarte wird an die Markierung an der
        linken Ecke der Latrine gelegt. Dies ist der Anfang der Warteschlange.
      </p>
      <p>
        Die 40 Aktionskarten werden ebenfalls gemischt und als verdeckter Nachziehstapel bereitgelegt. Jeder
        Spieler zieht 2 Aktionskarten und nimmt diese auf die Hand. Ein Startspieler wird bestimmt.
      </p>
      <h3>Spielablauf</h3>
      <p>
        Der Startspieler beginnt, dann sind die Spieler im Uhrzeigersinn nacheinander am Zug. Wer am Zug ist
        (der sogenannte Zugspieler), geht nach folgendem Spielablauf vor.
      </p>
      <h3>1. Rundenmarker entfernen</h3>
      <p>
        Der Zugspieler nimmt einen Rundenmarker von jeder Römerkarte in seiner Latrine und legt diese zum
        Vorrat zurück. Die Rundenmarker zeigen die Runden, die ein Römer noch auf der Latrine sitzen muss. Die
        Zahl oben links auf den Römerkarten gibt an, wie viele Rundenmarker zunächst auf der Karte abzulegen
        sind. Pro Runde wird dann ein Rundenmarker entfernt.
      </p>
      <h3>2. Sesterzen kassieren</h3>
      <p>
        Liegen auf einer Römerkarte keine Rundenmarker mehr, so kassiert der Zugspieler die auf der Römerkarte
        rechts oben angegebene Anzahl Sesterzen. Die Anzahl und der Wert der eigenen Münzen muss immer für
        alle Spieler erkennbar sein.
      </p>
      <p>
        Römer ohne Rundenmarker verlassen die Latrine und werden direkt nach dem Kassieren der Sesterzen aus
        der Latrine entfernt. Entfernte Römerkarten werden in einem offenen Ablagestapel gesammelt.
      </p>
      <h3>3. Latrinen neu besetzen</h3>
      <p>
        Der Zugspieler muss freigewordene Latrinenplätze mit Römerkarten neu besetzen. Er nimmt die Römerkarte
        vom Anfang seiner eigenen Warteschlange und legt sie auf einen freien Platz in seiner Latrine. Auf
        diese Römerkarte wird die links oben angegebene Anzahl an Rundenmarkern gelegt. Mit bestimmten
        Aktionskarten kann auf die Reihenfolge der Römerkarten in den Warteschlangen der Spieler eingewirkt
        werden.
      </p>
      <p>
        Senatoren wollen nicht neben Sklaven sitzen. Es darf also in einer Latrine keine Römerkarte mit einem
        Senator neben einer Römerkarte mit einem Sklaven liegen. Aktionskarten Villa Dixius bleiben für diese
        Regel außer Betracht.
      </p>
      <p>
        Frauen dürfen zu zweit auf einen Latrinenplatz gesetzt werden. Der Zugspieler kann also einen freien
        Platz mit zwei Römerinnen gleichzeitig neu belegen oder zu einer schon vorhandenen Römerin eine
        weitere Römerin aus der Warteschlange hinzusetzen. Die beiden Karten werden übereinander gelegt.
      </p>
      <p>
        Grundsätzlich muss der Zugspieler alle freien Plätze in seiner Latrine neu besetzen. Nur durch die
        Tatsache, dass Senatoren nicht neben Sklaven sitzen wollen, können Plätze frei bleiben. Der Zugspieler
        ist nicht verpflichtet, Aktionskarten auszuspielen, um einen Latrinenplatz besetzen zu können.
      </p>
      <p>
        Beispiel – Der Latrinenplatz in der Mitte ist frei (geworden) und muss neu besetzt werden. Das
        Verwenden der ersten Römerkarte in der Warteschlange ist aber nicht zulässig. Es handelt sich um einen
        Sklaven, der nicht neben den Senator (linker Latrinenplatz) gelegt werden darf. Der Zugspieler kann
        entweder diesen Platz unbesetzt lassen (was von Vorteil sein kann) oder mittels einer Aktionskarte
        eine andere, passende Römerkarte nach vorne in die Warteschlange bringen (was er aber nicht muss).
      </p>
      <h3>Ergänzen der Warteschlange</h3>
      <p>
        Sind alle Römerkarten aus der Warteschlange eines Spielers aufgebraucht, so zieht dieser Spieler
        sofort (auch außerhalb seines Zuges) 5 neue Römerkarten vom Nachziehstapel und legt diese offen in der
        gezogenen Reihenfolge als seine neue Warteschlange aus. Ist der Nachziehstapel der Römerkarten
        aufgebraucht, wird der Ablagestapel gemischt und als neuer verdeckter Nachziehstapel verwendet. Im
        Laufe des Spiels kann eine Warteschlange auch aus mehr als 5 Römerkarten bestehen.
      </p>
      <h3>4. Aktionskarte ziehen</h3>
      <p>
        Der Zugspieler zieht eine Aktionskarte vom Nachziehstapel und nimmt sie zu seinen Handkarten. Damit
        ist sein Zug beendet.
      </p>
      <h3>Ausspielen von Aktionskarten</h3>
      <p>
        Jeder Spieler darf beliebig viele Aktionskarten auf der Hand halten. Die Zahl rechts unten auf den
        Aktionskarten gibt an, wie oft die jeweilige Karte im Spiel vorhanden ist.
      </p>
      <p>
        Das Ausspielen von Aktionskarten darf nur im eigenen Zug erfolgen. Der Zugspieler entscheidet, wie
        viele Aktionskarten er ausspielt und zu welchem Zeitpunkt in seinem Zug. So könnte er etwa eine
        Aktionskarte ausspielen, dann seinen eigentlichen Spielzug beginnen (Rundenmarker entfernen), 2
        weitere Aktionskarten ausspielen, seinen eigentlichen Spielzug fortsetzen, usw.
      </p>
      <p>
        Ausgespielte Aktionskarten werden in einem offenen Ablagestapel gesammelt. Ist der Nachziehstapel der
        Aktionskarten aufgebraucht, wird der Ablagestapel gemischt und als neuer verdeckter Nachziehstapel
        verwendet.
      </p>
      <h3>Spielende</h3>
      <p>
        Das Spiel gewinnt, wer als erster eine vorher festgelegte Anzahl an Sesterzen erwirtschaftet hat.
        Empfehlenswert sind bei 2 Spielern 30 Sesterzen, bei 3 Spielern 25 Sesterzen und bei 4 bis 6 Spielern
        20 Sesterzen.
      </p>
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
  );
}
