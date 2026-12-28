<!-- built by scripts/pages.mjs -->

<p><a href="../../PATCHNOTES.md">← Alle Patches</a></p>

<p><img src="patch-v1-40-0-top.svg" width="100%" alt="Alle: Figuren und Würfel-Knopf"></p>

<p><img src="../patch/alle.svg" width="100%" alt="Alle"></p>

- **Fix** · Frosch-Unterarme außen am Körper; Eisbär-Ohren ragen nicht mehr heraus
- **Überarbeitung** · Rotschopf-Rucksack größer mit zwei Trägern
- **Überarbeitung** · Stadtgold: Würfeln / Zug beenden ist ein breiter Knopf, immer an derselben Stelle
- **Überarbeitung** · Stadtgold-Lobby: Bot-Knopf direkt auf den leeren Podesten

### Alle 26 kleinen Patches darin

<p><img src="../patch/alle.svg" width="100%" alt="Alle"></p>

- **Intern** · Tailwind Aufräumen: rund 1.000 Zeilen alter CSS-Regeln entfernt, die auf Klassen zielten, die nirgends mehr im Code vorkommen; keine sichtbare Änderung <sub>v1.39.8</sub>
- **Intern** · Tailwind Schritt 7b: Stadtgold-Spielbildschirm (Spielerleiste, Zugpanel, Handel, Versteigerung, Handkarten, Grundstückskarten, Overlays) auf Tailwind umgestellt; Aussehen unverändert (Computed-Styles vorher/nachher verglichen) <sub>v1.39.7</sub>
- **Intern** · Tailwind Schritt 7a: Stadtgold-Lobby, Einstellungen, Figurenwahl, Regeln und Spielstein-Icons auf Tailwind umgestellt; Aussehen unverändert (Computed-Styles vorher/nachher verglichen) <sub>v1.39.6</sub>
- **Intern** · Tailwind Schritt 6: Hoppelstumpf (Lobby, Spielbildschirm, Regeln) auf Tailwind umgestellt; Aussehen unverändert (Computed-Styles vorher/nachher verglichen) <sub>v1.39.5</sub>
- **Intern** · Tailwind Schritt 5: Farbblitz (Lobby und Spielbildschirm) auf Tailwind umgestellt; der Umsteller setzt jetzt `!` wo eine alte, nicht umgestellte Klasse sonst gewinnen würde; Aussehen unverändert (Computed-Styles vorher/nachher verglichen) <sub>v1.39.4</sub>
- **Intern** · Tailwind Schritt 4: Orakel (Lobby, Tisch, Karten, Ansagen, Wertung, Regeln) auf Tailwind umgestellt; Aussehen unverändert (Computed-Styles vorher/nachher verglichen) <sub>v1.39.3</sub>
- **Intern** · Tailwind Schritt 3: Mensch-Spielbildschirm (HUD, Spielerliste, Würfeln, Verlassen-Dialog, Game-Over, Ladeanzeige) auf Tailwind umgestellt; Aussehen unverändert (Computed-Styles vorher/nachher verglichen) <sub>v1.39.2</sub>
- **Intern** · Tailwind Schritt 2: Landing, Lobbys, Buttons, Glas-Panels, Eingabefelder und Host-Chip sind auf Tailwind umgestellt (einmalige Klassen direkt im Markup, wiederverwendete wie `btn` und `glass` in `components.css`); der Reset liegt jetzt im `base`-Layer; Aussehen unverändert (Computed-Styles aller Landing- und Lobby-Elemente vorher/nachher verglichen) <sub>v1.39.1</sub>
- **Intern** · Tailwind v4 ist eingerichtet (ohne Reset, neben dem alten CSS); als erster Schritt sind der Verbindungs-Hinweis und der Lade-Kringel umgestellt, das Aussehen bleibt gleich <sub>v1.39.0</sub>
- **Neu** · Ruckel-Diagnose: Hängt man `&perf=1` an die Adresse, zeigt jede 3D-Szene ein fps-Feld sowie Draw-Calls, Dreiecke und die aktuelle Auflösung <sub>v1.38.8</sub>
- **Fix** · Frosch: der helle Bauchfleck ist jetzt direkt in den Körper gemalt statt als zweite Form darüber, also kein Durchstoßen oder Zucken mehr <sub>v1.38.7</sub>
- **Fix** · Farbblitz kann nur noch bei der letzten Karte gerufen werden (der Knopf erscheint erst dann), nicht schon bei zwei Karten · Frosch: der Bauchfleck atmet jetzt mit dem Körper statt allein zu pulsieren und durch die Haut zu drücken · Ruckeln: alle Szenen senken die Auflösung automatisch, wenn die Bildrate länger einbricht, und beim Flug zur „Von oben“-Ansicht (Mensch, Hoppelstumpf) <sub>v1.38.6</sub>
- **Fix/Neu** · Farbblitz: „Farbblitz!“ wird nur noch angesagt, wenn wirklich nur noch EINE Karte in der Hand ist (nicht bei zwei), die Figuren reagieren sofort beim Ausspielen: erschrocken bei +4, traurig bei +2, genervt beim Aussetzen; der Namensschild schwebt über dem Kopf, das Gesicht bleibt frei · Stadtgold: Flug zur Draufsicht ruckelt weniger (niedrigere Auflösung während des Flugs, Obergrenze in der Draufsicht) <sub>v1.38.5</sub>
- **Neu/Fix** · Alle Räume etwas dunkler (weniger Fülllicht, weicheres Licht) · Stadtgold: Tasten F (Folgen) und O (Übersicht), Regler und Schließen-Knöpfe im Spielstil (Gold), ?-Knopf für die Freie-Kamera-Hilfe oben bei den Kameraknöpfen, weicherer Flug zur Draufsicht ohne Zwischenstopp, Münze im Sparschwein mittig im Schlitz, Frosch: Arme liegen nicht mehr auf dem Bauch · Mensch/Hoppelstumpf: „Von oben“ sieht jetzt wie ein Knopf aus <sub>v1.38.3</sub>
- **Neu/Fix** · Stadtgold: neue Ansicht „Übersicht“, Kamerawahl im Spielstil (Gold statt Weiß), Regeln-Knopf links unter den Spielern, Regelbuch links, Ton-Knopf nur noch unter „Ansicht“, Karten-Kamera fährt näher an den Kartenstapel, „g“ im Titel nicht mehr abgeschnitten · Alle Spiele: „Du bist Host“ in Gold · Mensch: Draufsicht genau auf die Brettmitte · Hoppelstumpf: Ansicht „Von oben“ (steile Sicht von oben) <sub>v1.38.2</sub>
- **Neu** · Mensch ärgere dich nicht: Ansicht „Von oben“ (T) · Stadtgold: Draufsicht zeigt genau die Brettmitte, das Regelbuch steht links und hat eigenen Scrollbalken und Schließen-Knopf im Spielstil <sub>v1.38.1</sub>

<p><img src="../patch/farbblitz.svg" width="100%" alt="Farbblitz"></p>

- **Neu** · Wer auf eine Karte herunterspielt, wird automatisch mit „Farbblitz!“ angesagt (Banner, Ton; die Fangregel bleibt) · Die Figuren reagieren: erschrocken bei +4 und beim Erwischtwerden (Pupillen klein, offener Mund), grinsend bei „Farbblitz!“ und beim Sieg <sub>v1.38.4</sub>
- **Fix** · Handgelenk der Figuren: die Hand bleibt vollständig, die Manschette ist etwas größer und deckt den unteren Rand der Hand ab <sub>v1.37.8</sub>
- **Fix** · Am Handgelenk der Figuren schaut kein Stück Hand mehr aus der Manschette <sub>v1.37.7</sub>
- **Fix** · Die Hände der Figuren sitzen jetzt mittig in der Manschette: das Handgelenk liegt auf der echten Handachse, nicht mehr neben dem Ärmel <sub>v1.37.6</sub>
- **Fix** · Die Arme der Figuren sind von Anfang an da (auch vor dem Austeilen, die Hände liegen dann auf dem Tisch) und sehen natürlicher aus: Schulter, Ellbogen nach unten außen, Manschette um das Handgelenk <sub>v1.37.5</sub>
- **Fix** · Die Unterarme der Figuren setzen die Handachse fort: die Manschette sitzt rund um das ganze Handgelenk, die Hand hängt wie bei einem echten Arm am Arm <sub>v1.37.4</sub>
- **Fix** · Die Figuren haben wieder eine Manschette in der Spielerfarbe am Handgelenk, die Ärmel und Hände sichtbar verbindet <sub>v1.37.3</sub>
- **Fix** · Die Hände der Figuren schweben nicht mehr: der Ärmel reicht jetzt bis in die Hand <sub>v1.37.2</sub>
- **Fix** · Die Figuren haben nur noch ihre eigenen Hände: der alte Unterarm und die Manschette der schwebenden Hände sind weg, der Ärmel endet am Handgelenk <sub>v1.37.1</sub>

<p><img src="../patch/stadtgold.svg" width="100%" alt="Stadtgold"></p>

- **Neu** · Regelbuch („Regeln“), Ansicht „Von oben“ (T) und Kamera auf jede Figur, die Karte fliegt bei Karten-Feldern automatisch von oben und zurück, Geld-Schild/„Landet hier“/Kamera-Hilfe überdecken kein Fenster mehr · Kein automatisches Versteigern mehr; eigene Grundstücke lassen sich versteigern (Erlös an den Verkäufer) · Häuser und Hotels: jeder Spieler hat seinen eigenen Vorrat (32/12) · Fix: flackernde Fenster an Favoritenstraße/Herrengasse, Schlange von innen sichtbar <sub>v1.38.0</sub>

<p><a href="../../PATCHNOTES.md">← Alle Patches</a></p>
