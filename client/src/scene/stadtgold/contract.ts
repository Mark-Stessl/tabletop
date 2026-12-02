// Contract between the Stadtgold UI layer (src/ui/stadtgold + src/net) and the Stadtgold 3D scene
// (src/scene/stadtgold). The scene is a pure view: it renders `game`, animates `events` and reports
// clicks. It never talks to the network and never changes game state.

import type { SgSeat, stadtgold } from '@tabletop/shared';

export type SgLang = 'de' | 'en';

export interface SgSceneProps {
  /** null in the lobby (scene shows the empty board, seats' tokens lined up beside it) */
  game: stadtgold.State | null;
  seats: SgSeat[];
  /** events from the latest snapshot, replayed as animations (dice, token moves, buys, buildings) */
  events: stadtgold.GameEvent[];
  /** game.seq the events belong to — animate only when it changes */
  eventsSeq: number;
  /** local player id (camera sits on that player's side), null = spectator */
  myId: string | null;
  lang: SgLang;
  /** 'slow' | 'normal' | 'fast' from settings */
  animationSpeed: stadtgold.Settings['animationSpeed'];
  /** space index currently selected in the UI (highlighted on the board), null = none */
  selectedSpace: number | null;
  /** player clicked a board space (open the property card) */
  onSpaceClick: (space: number) => void;
  /** player clicked the dice when it's their roll (same as the Roll button) */
  onDiceClick?: () => void;
  /** dice animation finished for the latest diceRolled event, so the HUD can reveal the result */
  onDiceSettled?: (dice: [number, number]) => void;
  /** true while any move/dice animation for the latest events is still playing (UI may delay prompts) */
  onAnimatingChange?: (animating: boolean) => void;
}

// The scene module must export (from src/scene/stadtgold/SgScene.tsx):
//   export function SgScene(props: SgSceneProps): JSX.Element  — renders its own <Canvas> filling its parent.
//   export function SgBoardPreview(): JSX.Element               — non-interactive slowly rotating board for menus.
