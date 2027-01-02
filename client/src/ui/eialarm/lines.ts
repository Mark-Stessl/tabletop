// What Hildegard says. One list per little gag she plays (same order as in the scene), plus the moments of a turn.
const LINES = {
  gag0: ['Was guckst du?', 'Ich hab dich im Auge.', 'Das hab ich gehört!', 'Pfoten weg von meinem Nest.', 'Ich merk mir dein Gesicht.'],
  gag1: ['Ganz ruhig …', 'Uaaah … fünf Minuten noch.', 'Mein Rücken!', 'Kurz strecken, dann brüte ich weiter.', 'War da was?'],
  gag2: ['Nur ein Flattern!', 'Huch, das zieht!', 'Fast wäre ich geflogen.', 'Das kitzelt!', 'Federn sitzen noch.'],
  gag3: ['Hicks!', 'Hicks! Das war der Mais.', 'Verzeihung. Hicks!', 'Ich hab … hicks … nichts getrunken.'],
  gag4: ['Ein Ei! Falscher Alarm.', 'Ups. Das war so nicht geplant.', 'Frühstück ist fertig!', 'Schon wieder eins.', 'Wer das isst, kriegt Ärger.'],
  gold: ['Ein goldenes Ei! Finger weg, das ist meins!', 'Gold?! Ich wusste, dass ich besonders bin.', 'Nicht anfassen! Das kommt in die Vitrine.'],
  gag5: ['Puh, Glück gehabt!', 'Brrr, kalter Kolben!', 'Noch so einer und ich hebe ab.', 'Mir wird ganz wuschig.', 'Meine Nerven!'],
  alarm: ['EI-ALARM! {n}, raus aus meinem Stall!', 'Jetzt reicht’s, {n}!', '{n}, du weckst das ganze Dorf!', 'Das war mein Lieblingsfach, {n}!', 'Raus hier, {n}!'],
  ich: ['Du bist dran. Aber leise!', 'Du bist dran. Trau dich!', 'Du bist dran: Welches Fach darf’s sein?', 'Du bist dran. Dein Mais, dein Risiko.', 'Du bist dran. Ich schlafe … fast.'],
  andere: ['{n} ist dran.', 'Vorsicht, {n} …', 'Na, {n}? Ich warte.', '{n} zittert ja schon.', 'Zeig mal, was du kannst, {n}.'],
  knapp: ['Nur noch {k} Fächer. Viel Glück, {n}.', '{k} Fächer, {n}. Ich sag ja nix.', 'Jetzt wird’s eng, {n}.'],
  komm: ['Noch ein Ei im Karton!', 'Willkommen, {n}!', '{n}? Setz dich. Und leise.', 'Schon wieder Besuch.'],
  geh: ['Tschüss, {n}!', 'Endlich mehr Ruhe.', '{n} hat kalte Füße bekommen.', 'Einer weniger, der nervt.'],
};
const left: Record<string, string[]> = {};
/** every line once before one comes back */
export function say(kind: keyof typeof LINES, n = '', k = 0) {
  if (!left[kind]?.length) left[kind] = [...LINES[kind]].sort(() => Math.random() - 0.5);
  return left[kind]!.pop()!.replace('{n}', n).replace('{k}', String(k));
}
