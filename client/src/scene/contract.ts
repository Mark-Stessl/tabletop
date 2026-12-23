// Contract between the UI layer (App/HUD, owned by src/ui + src/net) and the 3D scene (src/scene).
// The scene is a pure view: it renders `state`, animates `events`, and reports clicks.
// It never talks to the network.

import type { ActionKind, Color, DiceThrow, GameEvent, GameState } from '@tabletop/shared';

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
  /** true when it is my turn, state.dice === null and no throw is under way — the die glows and can be picked up */
  canRoll: boolean;
  onPieceClick: (piece: number) => void;
  /** legacy click on the die; the physical die handles taps itself (auto-throw), so this is unused */
  onDiceClick?: () => void;
  /** called when the die has come to rest after a roll, so the HUD can reveal the number */
  onDiceSettled?: (value: number) => void;
  /** a boat has just reached a buoy (its animation has arrived there) */
  onAction?: (hit: { action: ActionKind; color: Color; done: boolean }) => void;

  // ---- physical die ----
  /** the value the host decided for my pending roll (private 'preroll'); null until it arrives */
  preroll?: number | null;
  /** increment to make the die do an automatic throw with a natural gesture (Roll button / Space) */
  autoThrow?: number;
  /** the player picked up the die or an automatic throw started: a throw is now under way */
  onThrowStart?: () => void;
  /** the throw is recorded and steered to the pre-rolled value: send it with 'roll'.
   *  null = no pre-roll arrived in time, send a plain roll (the die adopts the 'rolled' value). */
  onThrow?: (t: DiceThrow | null) => void;
  /** pose of the die in my hand (POSE_SIZE floats), ~12/s while holding */
  onDicePose?: (p: number[]) => void;
  /** live poses of the die in another player's hand; returns unsubscribe */
  subscribeDicePose?: (fn: (color: Color, p: number[]) => void) => () => void;
  /** the scene has loaded and drawn its first frames (the loading screen fades out) */
  onReady?: () => void;
  /** the replayed events (dice, hops, captures) start or finish playing; called synchronously when new events start */
  onAnimatingChange?: (busy: boolean) => void;
}

// The scene module must export:
//   export function GameScene(props: GameSceneProps): JSX.Element   (from src/scene/GameScene.tsx)
// It renders its own <Canvas> filling its parent element.
