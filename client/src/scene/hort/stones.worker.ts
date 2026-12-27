// Works Glutruine's sounds out beside the game, so no frame waits for them.
import { takes, type Style } from './stones';

const host = self as unknown as { onmessage: (e: MessageEvent<Style>) => void; postMessage: (m: unknown, move?: Transferable[]) => void };
host.onmessage = (e) => {
  for (const [name, make] of takes(e.data)) {
    const data = make();
    host.postMessage({ name, data }, [data.buffer]);
  }
  host.postMessage(null);
};
