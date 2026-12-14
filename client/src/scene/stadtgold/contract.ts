// Contract between the Stadtgold UI layer (src/ui/stadtgold + src/net) and the Stadtgold 3D scene
// (src/scene/stadtgold). The scene is a pure view: it renders `game`, animates `events` and reports
// clicks. It never talks to the network and never changes game state.

import type { DiceThrow2, SgSeat, stadtgold } from '@tabletop/shared';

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
  /** money shown on the table while the events that moved it are still being acted out */
  heldCash?: Record<string, number> | null;
  lang: SgLang;
  /** 'slow' | 'normal' | 'fast' from settings */
  animationSpeed: stadtgold.Settings['animationSpeed'];
  /** space index currently selected in the UI (highlighted on the board), null = none */
  selectedSpace: number | null;
  /** player clicked a board space (open the property card) */
  onSpaceClick: (space: number) => void;
  /** legacy (scripted dice), unused: the physical dice are grabbed or tapped directly (see onThrow) */
  onDiceClick?: () => void;
  /** dice animation finished for the latest diceRolled event, so the HUD can reveal the result */
  onDiceSettled?: (dice: [number, number]) => void;
  /** true while any move/dice animation for the latest events is still playing (UI may delay prompts) */
  onAnimatingChange?: (animating: boolean) => void;
  /** the scene has shown everything the events of batch `seq` caused */
  onEventsShown?: (seq: number) => void;
  /** a figure has just crossed Start on the board */
  onPassGo?: (player: string) => void;

  // ---- physical dice (all optional; without `onThrow` the dice are only replayed, never picked up) ----
  /** I may pick up and throw the dice now (my roll is due and nothing is in flight) */
  canRoll?: boolean;
  /** the host's pre-rolled values for my pending roll (null = none / not my roll) */
  preroll?: [number, number] | null;
  /** increment to make the dice throw themselves with a natural gesture (Roll button) */
  autoThrow?: number;
  /** the dice left the table into my hand (pointer grab or automatic throw) */
  onThrowStart?: () => void;
  /** my throw was simulated and steered to `preroll`: send it with the roll (null = roll without a recording) */
  onThrow?: (t: DiceThrow2 | null) => void;
  /** live pose of both dice in my hand (~12/s, SG_DICE_POSE_SIZE floats) */
  onDicePose?: (p: number[]) => void;
  /** other players' hand poses */
  subscribeDicePose?: (fn: (playerId: string, p: number[]) => void) => () => void;

  // ---- camera (HUD buttons) ----
  /** chosen view; the camera flies there when this or cameraNonce changes.
   * 'follow' = the active figure, 'mine' = my figure, 'player' = the figure of `cameraPlayer`,
   * 'topDown' = straight down, the whole board inside `safeArea` */
  cameraView?: 'overview' | 'topDown' | 'roomOverview' | 'follow' | 'mine' | 'player' | 'free';
  cameraNonce?: number;
  /** 'player' view: whose figure the camera follows */
  cameraPlayer?: string | null;
  /** px of the screen edges covered by HUD panels; the top-down view (also the one my card glides to)
   * fits the whole board into the rest. Default: the HUD bars' usual heights, nothing at the sides */
  safeArea?: { top: number; right: number; bottom: number; left: number };
  /** changes when the opening flight over the city should play (0 = none) */
  introNonce?: number;
  /** called once the scene has loaded and drawn its first frames (the loading screen can go) */
  onReady?: () => void;
  /** slow automatic orbit */
  cinematic?: boolean;
}

// The scene module must export (from src/scene/stadtgold/SgScene.tsx):
//   export function SgScene(props: SgSceneProps): JSX.Element  — renders its own <Canvas> filling its parent.
//   export function SgBoardPreview(): JSX.Element               — non-interactive slowly rotating board for menus.
