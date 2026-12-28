// Works Glutruine's sounds out beside the game, so no frame waits for them.
import { takes } from './stones';

const host = self as unknown as { onmessage: () => void; postMessage: (m: unknown, move?: Transferable[]) => void };
host.onmessage = () => {
  for (const [name, make] of takes()) {
    const data = make();
    host.postMessage({ name, data }, [data.buffer]);
  }
  host.postMessage(null);
};
