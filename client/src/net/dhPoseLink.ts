// Drachenhort's stones on the move, from the room transport to the table. Kept outside React state so a
// stream of positions never re-renders the app.

type Listener = (p: number[], d: number, seq: number) => void;
const listeners = new Set<Listener>();

export function emitDhPose(p: number[], d: number, seq: number) {
  listeners.forEach((fn) => fn(p, d, seq));
}

export function subscribeDhPose(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
