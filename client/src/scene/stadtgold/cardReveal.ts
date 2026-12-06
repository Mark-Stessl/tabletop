// Hand-over between the 3D card (SgFx) and the big flat card on screen (ui/stadtgold/Overlays):
// the 3D card lifts off the deck towards the camera and calls reveal(); the HUD then opens the card
// and keeps `open` set while it is shown, so the 3D card waits and only drops back onto the deck once
// the player has closed it.

type Listener = (deck: string, cardId: string) => void;
const listeners = new Set<Listener>();

export const cardReveal = {
  /** the flat card is on screen */
  open: false,
  /** my own card is due and waits on its deck for my click: nothing else may pop up meanwhile */
  waiting: false,
  reveal(deck: string, cardId: string) {
    listeners.forEach((f) => f(deck, cardId));
  },
  subscribe(f: Listener) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
};
