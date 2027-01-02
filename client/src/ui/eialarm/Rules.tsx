// The rulebook: a book bound in the red stripes of the lid. Each leaf really turns; picture on the left, one rule on the right.
import { useEffect, useRef, useState, type ReactNode } from 'react';

const pic = (i: number) => new URL(`./buch/${i + 1}.webp`, import.meta.url).href;
const PAGES: { h: string; t: ReactNode; q: string }[] = [
  { h: 'Mais ins Fach', t: <>Wenn du dran bist, steckst du <b>einen Maiskolben</b> in ein freies Fach. Klick einfach darauf.</>, q: 'Aber leise! Ich brüte.' },
  { h: 'Dreh die Kiste', t: <>Die Kiste hat <b>vier Seiten mit je 6 Fächern</b>. Dreh sie mit den Pfeilen, mit A und D oder zieh mit der Maus.</>, q: 'Mir wird schon schwindelig.' },
  { h: 'Ei-Alarm!', t: <><b>Ein Fach</b> weckt mich auf. Wer es erwischt, ist raus. Danach werden alle Fächer geleert und es geht weiter.</>, q: 'Welches? Das verrate ich nicht.' },
  { h: 'Wer übrig bleibt', t: <>Wer als <b>Letzter</b> noch im Eierkarton sitzt, gewinnt und darf ganz oben aufs Podest.</>, q: 'Na gut. Respekt.' },
];
const Left = ({ i }: { i: number }) => <div className="blatt links"><img src={pic(i)} alt="" draggable={false} /></div>;
const Right = ({ i }: { i: number }) => (
  <div className="blatt rechts"><span className="nr">{i + 1}</span><h2>{PAGES[i].h}</h2><p>{PAGES[i].t}</p><q>{PAGES[i].q}</q></div>
);

export function Rules({ close }: { close: () => void }) {
  const [at, setAt] = useState(0), [to, setTo] = useState<number | null>(null);
  const leaf = useRef<HTMLDivElement>(null), x = useRef<number | null>(null);
  const go = (n: number) => { if (to === null && n !== at && n >= 0 && n < PAGES.length) setTo(n); };
  useEffect(() => {
    if (to === null) return;
    const fwd = to > at, a = leaf.current!.animate([{ transform: `rotateY(${fwd ? 0 : -180}deg)` }, { transform: `rotateY(${fwd ? -180 : 0}deg)` }], { duration: 520, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'forwards' });
    a.onfinish = () => { setAt(to); setTo(null); };
    return () => a.cancel();
  }, [to]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'd' || e.key === 'ArrowRight') go(at + 1);
      if (e.key === 'a' || e.key === 'ArrowLeft') go(at - 1);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const fwd = to !== null && to > at, now = to ?? at;
  return (
    <div className="buchraum" onClick={close}>
      <section className="buch" role="dialog" aria-label="Regeln" onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => (x.current = e.clientX)} onPointerUp={(e) => { const d = e.clientX - (x.current ?? e.clientX); x.current = null; if (Math.abs(d) > 50) go(at + (d < 0 ? 1 : -1)); }}>
        <header><b>Hildegards Stallordnung</b></header>
        <button className="zu" aria-label="Regeln schließen" onClick={close}><svg className="ico" viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18" /></svg></button>
        <div className="seitenpaar">
          <Left i={to === null ? at : fwd ? at : to} /><Right i={to === null ? at : fwd ? to : at} />
          {to !== null && <div className="leaf" ref={leaf}><Right i={fwd ? at : to} /><div className="kehr"><Left i={fwd ? to : at} /></div></div>}
        </div>
        <footer>
          <button className="blaettern" disabled={now === 0} aria-label="Zurückblättern" onClick={() => go(at - 1)}><svg className="ico" viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
          {PAGES.map((p, i) => <button key={i} className="eipunkt" aria-label={p.h} aria-current={i === now} onClick={() => go(i)} />)}
          <button className="blaettern" disabled={now === PAGES.length - 1} aria-label="Weiterblättern" onClick={() => go(at + 1)}><svg className="ico" viewBox="0 0 24 24"><path d="M9 5L16 12L9 19" /></svg></button>
        </footer>
      </section>
    </div>
  );
}
