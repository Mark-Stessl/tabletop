// "Quellen & Lizenzen": who made the samples and libraries we build on. The CC BY samples in the winner
// music have to be named where players can see it; their notes live beside the files in src/audio/.

import { useRef, type ReactNode } from 'react';

const SERIF = "[font-family:'Palatino_Linotype','Book_Antiqua',Palatino,Georgia,serif]";

const link = (href: string, label: string) => (
  <a href={href} target="_blank" rel="noreferrer" className="font-[650] text-[#9ecbff] underline underline-offset-[3px] hover:text-white">
    {label}
  </a>
);
const MIT = 'https://opensource.org/license/mit';
const APACHE = 'https://www.apache.org/licenses/LICENSE-2.0';
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/deed.de';

const PARTS: [string, ReactNode][] = [
  [
    'Instrumente der Siegermusik',
    <>
      Schnappalarm, Farbblitz und Hoppelstumpf: {link('https://github.com/nbrosowsky/tonejs-instruments', 'Tonejs Instruments')} von N. Brosowsky, darin Aufnahmen aus VSCO 2 (Sam Gossner, Simon Dalzell) und von Karoryfer.{' '}
      {link('https://creativecommons.org/licenses/by/3.0/deed.de', 'CC BY 3.0')}. Von uns geschnitten, transponiert und neu gemischt.
    </>,
  ],
  [
    'Schlagzeug',
    <>
      {link('https://github.com/sfzinstruments/virtuosity_drums', 'Virtuosity Drums')} von Versilian Studios und Karoryfer Samples, über {link('https://github.com/adewale/keyboardia', 'Keyboardia')}. {link(CC0, 'CC0')}.
    </>,
  ],
  [
    'Geräusche in Stadtgold',
    <>
      Von {link('https://freesound.org', 'Freesound')}: Artiom_Constantinov, Kate_is_yellow, ekfink, WavJunction.com, RFCaldas, IENBA und RDB. {link(CC0, 'CC0')}, bearbeitet.
    </>,
  ],
  [
    'Hintergrundmusik in Schnappalarm',
    <>„Lagune“ ist mit ChatGPT von OpenAI erstellt.</>,
  ],
  [
    'Karten in Orakel',
    <>Die Kartenbilder sind mit ChatGPT von OpenAI erstellt. Einige Profilbilder sind Ausschnitte daraus.</>,
  ],
  [
    'Geräusche in Orakel',
    <>
      Am Computer berechnet, Feuer, Wasser und Blätter nach Messungen an gemeinfreien Aufnahmen von {link('https://freesound.org', 'Freesound')} ({link(CC0, 'CC0')}). Die einzelnen Aufnahmen stehen in der {link('https://github.com/Mark-Stessl/tabletop/blob/main/scripts/sounds/SOURCES.md', 'Liste der Geräusche')}.
    </>,
  ],
  [
    'Bilder in Donnerbalken',
    <>Karten und Raumdekoration sind mit ChatGPT von OpenAI erstellt und von uns bearbeitet. Die Köpfe der Gäste sind Ausschnitte aus den Karten.</>,
  ],
  [
    'Musik und Geräusche in Donnerbalken',
    <>
      Tavernenmusik, Siegermusik und mehrere Geräusche sind mit KI von OpenAI erzeugt und von uns geschnitten und abgemischt, weitere sind selbst synthetisiert. Das Hämmern ist{' '}
      {link('https://freesound.org/people/Mihacappy/sounds/850175/', 'nailing.wav')} von Mihacappy, {link(CC0, 'CC0')}, bearbeitet.
    </>,
  ],
  [
    'Musik in Wolkenkurbel',
    <>„Propellerclub“ und „Siegerstepp“ sind mit KI von OpenAI erzeugt und von uns geschnitten. Alle Geräusche sind am Computer berechnet.</>,
  ],
  [
    'Geräusche in Die zersplitterte Krone',
    <>
      Am Computer berechnet, nach Messungen an gemeinfreien Aufnahmen von {link('https://freesound.org', 'Freesound')} ({link(CC0, 'CC0')}). Die einzelnen Aufnahmen stehen in der {link('https://github.com/Mark-Stessl/tabletop/blob/main/client/art/krone/SOUNDS.md', 'Liste der Geräusche')}.
    </>,
  ],
  [
    'Geräusche im Profil',
    <>
      Am Computer berechnet, Farbe, Münzen und Geschenk nach Messungen an gemeinfreien Aufnahmen von {link('https://freesound.org', 'Freesound')} ({link(CC0, 'CC0')}). Die einzelnen Aufnahmen stehen in der {link('https://github.com/Mark-Stessl/tabletop/blob/main/scripts/sounds/SOURCES.md', 'Liste der Geräusche')}.
    </>,
  ],
  [
    'Musik und Geräusche in Seeschlacht',
    <>„Tiefenwache“, „Heimathafen“ und alle Geräusche sind für Tabletop programmiert und am Computer erzeugt.</>,
  ],
  [
    'Software',
    <>
      three.js, React, React Three Fiber, drei, Motion, Sonner, NumberFlow, Supabase JS und Tailwind CSS ({link(MIT, 'MIT')}). Rapier und Draco ({link(APACHE, 'Apache 2.0')}). {link(`${import.meta.env.BASE_URL}lizenzen.txt`, 'Alle Lizenztexte')}.
    </>,
  ],
  [
    'Schrift',
    <>
      Fredoka ({link('https://openfontlicense.org', 'SIL Open Font License')}).
    </>,
  ],
];

export function Credits() {
  const box = useRef<HTMLDialogElement>(null);
  const close = () => box.current?.close();
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => box.current?.showModal()}
        className="absolute bottom-[calc(var(--safe-b)+2px)] left-[clamp(16px,3.4vw,52px)] cursor-pointer bg-transparent !p-[2px_6px] font-sans text-[12px] font-[600] leading-[1.4] text-[#ffffff99] underline underline-offset-[3px] [border:0] [transition:color_0.2s] hover:text-white"
      >
        Quellen &amp; Lizenzen
      </button>
      {/* the dialog fills the window, so a click beside the card lands on it and closes */}
      <dialog
        ref={box}
        aria-labelledby="credits-title"
        onClick={(e) => e.target === e.currentTarget && close()}
        className="group m-0 hidden h-[100dvh] max-h-none w-full max-w-none place-items-center bg-transparent p-[16px] text-white [border:0] open:grid backdrop:bg-[#07050acc]"
      >
        <div className="max-h-full w-[min(540px,100%)] overflow-y-auto rounded-[24px] bg-[#1c1624] p-[clamp(18px,3vw,28px)] text-left [box-shadow:inset_0_1px_0_#ffffff24,inset_0_0_0_1px_#ffffff1f,0_30px_60px_-20px_#000] [transition:opacity_0.22s_ease,translate_0.3s_cubic-bezier(0.2,1,0.3,1),scale_0.3s_cubic-bezier(0.2,1,0.3,1)] starting:scale-[0.96] starting:opacity-0 starting:[translate:0_10px] motion-reduce:transition-none">
          <header className="mb-[6px] flex items-center justify-between gap-[12px]">
            <h2 id="credits-title" className={`m-0 text-[26px] font-[700] leading-[1.15] ${SERIF}`}>
              Quellen &amp; Lizenzen
            </h2>
            <button
              type="button"
              aria-label="Schließen"
              onClick={close}
              className="grid size-[36px] flex-none cursor-pointer place-items-center rounded-[12px] bg-[#ffffff14] !p-0 text-white [border:0] [transition:background_0.2s,scale_0.15s] hover:bg-[#ffffff2e] active:scale-[0.92]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          {PARTS.map(([title, body]) => (
            <section key={title} className="mt-[16px]">
              <h3 className="m-0 mb-[4px] text-[14px] font-[800] text-[var(--home-hi,var(--home-c))]">{title}</h3>
              <p className="m-0 text-[14px] leading-[1.55] text-[#ffffffd6]">{body}</p>
            </section>
          ))}
        </div>
      </dialog>
    </>
  );
}
