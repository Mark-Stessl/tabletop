// Contract between the UI layer (App/HUD, owned by src/ui + src/net) and the 3D scene (src/scene).
// The scene is a pure view: it renders `state`, animates `events`, and reports clicks.
// It never talks to the network.

import type { Color, GameEvent, GameState } from '@tabletop/shared';

export interface GameSceneProps {
  state: GameState;
  /** events from the latest server message; replayed as animations (dice tumble, piece hop, capture) */
  events: GameEvent[];
  /** `state.version` the events belong to — animate only when it changes */
  eventsVersion: number;
  /** colour of the local player (camera sits behind this colour's side), null = spectator */
  myColor: Color | null;
  /** true when it is my turn and state.dice !== null — pieces in state.legalMoves glow and are clickable */
  canMove: boolean;
  /** true when it is my turn and state.dice === null — the die glows and is clickable */
  canRoll: boolean;
  onPieceClick: (piece: number) => void;
  onDiceClick: () => void;
  /** called when the dice tumble animation has landed, so the HUD can reveal the number */
  onDiceSettled?: (value: number) => void;
}

// The scene module must export:
//   export function GameScene(props: GameSceneProps): JSX.Element   (from src/scene/GameScene.tsx)
// It renders its own <Canvas> filling its parent element.
