// The games on the home page. A new game gets one entry here plus two pictures in ./shots
// (<id>.webp 2560 px wide and <id>-small.jpg 480 px wide, both of the 3D scene alone, without any menus).

import type { GameId } from '@tabletop/shared';
import { FLAT_VIEW } from '../../scene/quality';
import eggSmall from './shots/eialarm-small.jpg';
import egg from './shots/eialarm.webp';
import crocodoc from './shots/crocodoc.webp';
import crocodocSmall from './shots/crocodoc-small.jpg';
import eichhoernchen from './shots/eichhoernchen.webp';
import eichhoernchenSmall from './shots/eichhoernchen-small.jpg';
import farbblitz from './shots/farbblitz.webp';
import farbblitzSmall from './shots/farbblitz-small.jpg';
import hoppel from './shots/hoppel.webp';
import hoppelSmall from './shots/hoppel-small.jpg';
import mensch from './shots/mensch.webp';
import menschSmall from './shots/mensch-small.jpg';
import orakel from './shots/orakel.webp';
import orakelSmall from './shots/orakel-small.jpg';
import seeschlacht from './shots/seeschlacht.webp';
import seeschlachtSmall from './shots/seeschlacht-small.jpg';
import krone from './shots/krone.webp';
import kroneSmall from './shots/krone-small.jpg';
import donnerbalken from './shots/donnerbalken.webp';
import donnerbalkenSmall from './shots/donnerbalken-small.jpg';
import zinnenwacht from './shots/zinnenwacht.webp';
import zinnenwachtSmall from './shots/zinnenwacht-small.jpg';
import drachenhort from './shots/drachenhort.webp';
import drachenhortSmall from './shots/drachenhort-small.jpg';
import stadtgold from './shots/stadtgold.webp';
import stadtgoldSmall from './shots/stadtgold-small.jpg';
import wolkenkurbel from './shots/wolkenkurbel.webp';
import wolkenkurbelSmall from './shots/wolkenkurbel-small.jpg';

export interface HomeGame {
  id: GameId;
  name: string;
  kind: 'brett' | 'karten';
  players: string;
  /** what you do, in three words */
  about: string;
  text: string;
  /** the colour the page takes on while this game is shown */
  color: string;
  /** text on that colour, where the usual dark ink would not read */
  ink?: string;
  /** a lighter tone of it, for icons on the dark panels and the top of the buttons */
  light?: string;
  /** the code ticket's paper where the usual cream would clash: top, bottom, lower edge */
  paper?: [string, string, string];
  img: string;
  thumb: string;
  /** which part of the picture stays visible when it is cropped */
  focus: string;
}

export const ALL_GAMES: HomeGame[] = [
  { id: 'stadtgold', name: 'Stadtgold', kind: 'brett', players: '2–8', about: 'Handel & Versteigerung', text: 'Straßen kaufen, bauen und versteigern, mitten in Wien.', color: '#f2bd4b', img: stadtgold, thumb: stadtgoldSmall, focus: '70% 55%' },
  { id: 'farbblitz', name: 'Farbblitz', kind: 'karten', players: '2–6', about: 'Karten loswerden', text: 'Werde deine Karten zuerst los, am Tisch im Wohnzimmer.', color: '#54d98c', img: farbblitz, thumb: farbblitzSmall, focus: '50% 40%' },
  { id: 'mensch', name: 'Flutwacht', kind: 'brett', players: '2–6', about: 'Würfeln & rauswerfen', text: 'Bring deine vier Boote sicher in den Leuchtturm-Hafen.', color: '#45cfc0', img: mensch, thumb: menschSmall, focus: '50% 40%' },
  { id: 'orakel', name: 'Orakel', kind: 'karten', players: '3–6', about: 'Stiche ansagen', text: 'Sag deine Stiche voraus, unter den Sternzeichen.', color: '#ab8dff', img: orakel, thumb: orakelSmall, focus: '50% 40%' },
  { id: 'hoppel', name: 'Hoppelstumpf', kind: 'brett', players: '2–4', about: 'Hasenrennen', text: 'Hasenrennen auf einem Baumstumpf mit loser Rinde.', color: '#e8a862', img: hoppel, thumb: hoppelSmall, focus: '50% 45%' },
  { id:'eialarm', name:'Ei Alarm', kind:'brett',players:'2–6',about:'Mais stecken',text:'Steck deinen Mais ins Nest. Wer Hildegard in die Luft schießt, fliegt raus!',color:'#ffc452',img:egg,thumb:eggSmall,focus:'50% 50%' },
  { id: 'crocodoc', name: 'Schnappalarm', kind: 'brett', players: '2–6', about: 'Zahn drücken', text: 'Drück einen Zahn und hoffe, dass Lumo, Kora, Glimm oder der Bär nicht zuschnappt.', color: '#6bdaf6', img: crocodoc, thumb: crocodocSmall, focus: '50% 50%' },
  { id: 'seeschlacht', name: 'Seeschlacht', kind: 'brett', players: '2', about: 'Schiffe versenken', text: 'Finde und versenke die Flotte des Gegners, von der Kommandobrücke aus.', color: '#46b8ff', img: seeschlacht, thumb: seeschlachtSmall, focus: '50% 50%' },
  { id: 'eichhoernchen', name: 'Eichhörnchenalarm', kind: 'brett', players: '2–6', about: 'Äste ziehen', text: 'Zieh Äste aus der Eiche und lass möglichst wenige Eichhörnchen fallen.', color: '#ee8537', img: eichhoernchen, thumb: eichhoernchenSmall, focus: '50% 50%' },
  { id: 'zinnenwacht', name: 'Zinnenwacht', kind: 'brett', players: '2–4', about: 'Rennen zur Feste', text: 'Führe deine Ritter über den Königsweg zum Burgtor und wirf die anderen zurück.', color: '#b9bec4', img: zinnenwacht, thumb: zinnenwachtSmall, focus: '50% 50%' },
  { id: 'donnerbalken', name: 'Donnerbalken', kind: 'karten', players: '2–4', about: 'Burgturnier & stille Örtchen', text: 'Vermiete deine Häuschen an Ritter, Könige und Gaukler.', color: '#7d4c2c', ink: '#fbeedd', light: '#d9a474', img: donnerbalken, thumb: donnerbalkenSmall, focus: '50% 55%' },
  { id: 'drachenhort', name: 'Glutruine', kind: 'brett', players: '2–6', about: 'Steine ziehen', text: 'Zieh Steine aus der Ruine, ohne dass sie dem Drachen um die Ohren fliegt.', color: '#f4705c', img: drachenhort, thumb: drachenhortSmall, focus: '50% 45%' },
  { id: 'krone', name: 'Die zersplitterte Krone', kind: 'brett', players: '2–6', about: 'Sechs Völker, ein Thron', text: 'Führe deine Armee über die Pässe und sichere die Kronensplitter.', color: '#d3deea', paper: ['#ffffff', '#e6ecf3', '#b4c0cd'], img: krone, thumb: kroneSmall, focus: '50% 50%' },
  { id: 'wolkenkurbel', name: 'Wolkenkurbel', kind: 'brett', players: '2–6', about: 'Wettflug über den Wolken', text: 'Lass dich von Ballons nach oben tragen und weich den Stürmen aus, bis Feld 100.', color: '#8f9dff', img: wolkenkurbel, thumb: wolkenkurbelSmall, focus: '50% 45%' },
];

/** phones have no room for the big board games */
export const HOME_GAMES: HomeGame[] = FLAT_VIEW ? ALL_GAMES.filter((g) => g.id !== 'stadtgold' && g.id !== 'hoppel') : ALL_GAMES;
