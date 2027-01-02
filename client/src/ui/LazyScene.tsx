// Code-split the three.js scene so the landing page paints before the 3D bundle arrives.

import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_OUT } from './common';
import { useTableUp } from '../net/loading';
import kroneShot from './home/shots/krone.webp';
import wolkenkurbelShot from './home/shots/wolkenkurbel.webp';
import tavern from './donnerbalken/tavern.webp';
import { FLAT_VIEW } from '../scene/quality';
import type { Color } from '@tabletop/shared';
import type { BoardSize, HpMap } from '@tabletop/shared';
import type { GameSceneProps } from '../scene/contract';

const GameSceneImpl = lazy(() => (FLAT_VIEW ? import('../scene/MnFlat') : import('../scene/GameScene').then((m) => ({ default: m.GameScene }))));
const BoardPreviewImpl = lazy(() => import('../scene/GameScene').then((m) => ({ default: m.BoardPreview })));

/** If WebGL or the scene chunk fails, keep the UI usable instead of white-screening. */
export class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('[scene]', err);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="scene-failed absolute inset-0 grid [place-content:center] [justify-items:center] gap-[12px]">
        {this.props.fallback}
        {this.props.fallback && (
          <button className="btn btn--secondary btn--sm" onClick={() => location.reload()}>
            Neu laden
          </button>
        )}
      </div>
    );
  }
}

const LOADING = {
  mensch: { title: 'Flutwacht', line: 'Die Figuren stellen sich auf …' },
  hoppel: { title: 'Hoppelstumpf', line: 'Die Hasen hoppeln an den Tisch …' },
  eialarm:{title:'Ei-Alarm',line:'Hildegard macht es sich gemütlich …'},
  crocodoc: { title: 'Schnappalarm', line: 'Lumo knipst sein Licht an …' },
  seeschlacht: { title: 'Seeschlacht', line: 'Die Zentrale fährt hoch …' },
  farbblitz: { title: 'Farbblitz', line: 'Die Karten werden gemischt …' },
  orakel: { title: 'Orakel', line: 'Die Sterne ordnen sich …' },
  eichhoernchen: { title: 'Eichhörnchenalarm', line: 'Die Eiche wächst …' },
  zinnenwacht: { title: 'Zinnenwacht', line: 'Die Fackeln werden entzündet …' },
  drachenhort: { title: 'Glutruine', line: 'Die Ruine wird aufgeschichtet …' },
  krone: { title: 'Die zersplitterte Krone', line: 'Die Häuser rufen zu den Waffen …' },
  wolkenkurbel: { title: 'Wolkenkurbel', line: 'Die Ballons werden befüllt …' },
  donnerbalken: { title: 'Donnerbalken', line: 'Die Schänke wird geöffnet …' },
} as const;

/** games whose loading screen lies on a picture */
const PICTURE: Partial<Record<keyof typeof LOADING, string>> = { krone: kroneShot, wolkenkurbel: wolkenkurbelShot, donnerbalken: tavern };

/** Full loading screen over a game's scene until it has loaded and drawn its first frames
 * (same as Stadtgold's), fading out onto the running table. */
export function GameLoading({ game, show }: { game: keyof typeof LOADING; show: boolean }) {
  const t = LOADING[game];
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="loading"
          className={`sg-loading game-loading ${game === 'mensch' ? '![background:radial-gradient(70%_60%_at_50%_35%,#1d6b7c,#0e3547_75%,#061c27)] ![color:#f4ead0] [&_.sg-loading\\_\\_bar>span]:![background:#f0a63c]' : game === 'crocodoc' ? '![background:radial-gradient(70%_60%_at_50%_35%,#116693,#063559_75%,#021a2e)] ![color:#eafcff] [&_.sg-loading\\_\\_bar>span]:![background:#c0fa62]' : game === 'drachenhort' ? '![background:radial-gradient(70%_60%_at_50%_35%,#3b2f5a,#1b1628_75%,#0b0814)] ![color:#f6ead2] [&_.sg-loading\\_\\_bar>span]:![background:#ffc46b]' : game === 'zinnenwacht' ? '![background:radial-gradient(70%_60%_at_50%_35%,#3a3f45,#1b1e22_75%,#0a0b0d)] ![color:#f0e6cf] [&_.sg-loading\\_\\_bar>span]:![background:#aab0b6]' : game === 'eichhoernchen' ? '![background:radial-gradient(70%_60%_at_50%_35%,#1d5a43,#0b261e_75%,#04120d)] ![color:#fff0cf] [&_.sg-loading\\_\\_bar>span]:![background:#e0a25a]' : game === 'seeschlacht' ? '![background:radial-gradient(70%_60%_at_50%_35%,#0f3a6e,#071a33_75%,#020a16)] ![color:#e3f2ff] [&_.sg-loading\\_\\_bar>span]:![background:#46b8ff]' : ''}`}
          data-game={game}
          role="status"
          style={PICTURE[game] ? { background: `radial-gradient(75% 70% at 50% 48%, #0b0a12b8, #0b0a1266 60%, #0b0a12d9), url(${PICTURE[game]}) center / cover` } : undefined}
          initial={PICTURE[game] ? { opacity: 0 } : false}
          animate={{ opacity: 1, transition: { duration: 0.28, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: 0.7, ease: EASE_OUT } }}
        >
          <span className="sg-loading__eyebrow [font:800_12px/1_var(--font-display)] [letter-spacing:0.24em] uppercase [color:rgba(247,_217,_138,_0.8)]">Willkommen bei</span>
          <strong className="sg-loading__title">{t.title}</strong>
          <span className="sg-loading__bar relative w-[min(260px,_60vw)] h-[6px] mt-[10px] overflow-hidden rounded-[999px] [background:rgba(247,_217,_138,_0.14)] [box-shadow:inset_0_0_0_1px_rgba(247,_217,_138,_0.25)]" aria-hidden>
            <span />
          </span>
          <span className="[font:600_14px/1.3_var(--font-sans)] opacity-[0.75]">{t.line}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** ready flag for GameLoading plus a stable callback for the scene's onReady */
export function useSceneReady(): [boolean, () => void] {
  const [ready, setReady] = useState(false);
  useTableUp(ready);
  return [ready, useCallback(() => setReady(true), [])];
}

export function LazyGameScene(props: GameSceneProps) {
  const fallback = <div className="scene-fallback">3D-Ansicht nicht verfügbar</div>;
  const [ready, onReady] = useSceneReady();
  return (
    <SceneBoundary fallback={fallback}>
      <Suspense fallback={null}>
        <GameSceneImpl {...props} onReady={onReady} />
      </Suspense>
      <GameLoading game="mensch" show={!ready} />
    </SceneBoundary>
  );
}

/** Decorative landing/lobby board: fades in once loaded instead of popping. */
export function LazyBoardPreview({ players, onReady }: { players?: Color[]; onReady?: () => void }) {
  const [ready, setReady] = useState(false);
  return (
    <SceneBoundary fallback={null}>
      <Suspense fallback={null}>
        {/* stays invisible until the first smooth frames, then fades in over the drawn board */}
        <div className="board-fade board-fade--wait" data-ready={ready || undefined}>
          <BoardPreviewImpl
            players={players}
            onReady={() => {
              setReady(true);
              onReady?.();
            }}
          />
        </div>
      </Suspense>
    </SceneBoundary>
  );
}

const HpBoardPreviewImpl = lazy(() => import('../scene/hoppel/HpScene').then((m) => ({ default: m.HpBoardPreview })));

/** Decorative circling Hoppelstumpf table for the lobby backdrop. */
export function LazyHpBoardPreview({ seats }: { seats?: string[] }) {
  return (
    <SceneBoundary fallback={null}>
      <Suspense fallback={null}>
        <div className="board-fade">
          <HpBoardPreviewImpl seats={seats} />
        </div>
      </Suspense>
    </SceneBoundary>
  );
}

// ---- backdrops for the landing page and the lobbies: one per game ----

export type BackdropKind = 'mensch' | 'stadtgold' | 'farbblitz' | 'hoppel' | 'orakel' | 'crocodoc' | 'seeschlacht' | 'eichhoernchen' | 'zinnenwacht';

const SgPreviewImpl = lazy(() => import('../scene/stadtgold/SgScene').then((m) => ({ default: m.SgBoardPreview })));
const FbPreviewImpl = lazy(() => import('../scene/farbblitz/FbScene').then((m) => ({ default: m.FbBoardPreview })));
const OrPreviewImpl = lazy(() => import('../scene/orakel/OrScene').then((m) => ({ default: m.OrBoardPreview })));

/** The 3D backdrop of one game: invisible until its first smooth frames, then it fades in over the drawn board. */
export function LazyBackdrop({ kind, active = true, players, board, seats, map, harbour, onReady }: { kind: BackdropKind; active?: boolean; players?: Color[]; board?: BoardSize; seats?: string[]; map?: HpMap; harbour?: boolean; onReady?: () => void }) {
  const [ready, setReady] = useState(false);
  const done = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  return (
    <SceneBoundary fallback={null}>
      <Suspense fallback={null}>
        <div className="board-fade board-fade--wait board-fade--keep" data-ready={ready || undefined} data-active={active || undefined}>
          {kind === 'stadtgold' ? (
            <SgPreviewImpl onReady={done} active={active} />
          ) : kind === 'farbblitz' ? (
            <FbPreviewImpl onReady={done} active={active} />
          ) : kind === 'hoppel' ? (
            <HpBoardPreviewImpl seats={seats} map={map} onReady={done} active={active} />
          ) : kind === 'crocodoc' || kind === 'seeschlacht' || kind === 'eichhoernchen' || kind === 'zinnenwacht' ? null : kind === 'orakel' ? (
            <OrPreviewImpl onReady={done} active={active} />
          ) : (
            <BoardPreviewImpl players={players} board={board} harbour={harbour} onReady={done} active={active} />
          )}
        </div>
      </Suspense>
    </SceneBoundary>
  );
}
