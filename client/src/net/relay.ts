// The message relay between host and guests: one Supabase Realtime broadcast channel per room,
// `tabletop:mensch:<CODE>`. Supabase only forwards messages (no tables, no functions); the
// host tab stays authoritative. Presence tells who hosts the room: the host tracks
// { role: 'host' } under its own random key.
//
// Config (Vite env, public values): VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.
// VITE_SUPABASE_URL=mock is a dev-only stand-in that relays between tabs of the same origin
// with BroadcastChannel (no presence), for testing without a Supabase project.

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { cryptoAvailable, type Wire } from './secure';

const URL_ENV: string = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const KEY_ENV: string = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
const MOCK = URL_ENV === 'mock';
const EVENT = 'm';

export type OnlineSupport = 'ok' | 'not-configured' | 'insecure';

/** Can this build/page play online at all? */
export function onlineSupport(): OnlineSupport {
  if (!MOCK && !(URL_ENV && KEY_ENV)) return 'not-configured';
  if (!cryptoAvailable()) return 'insecure';
  return 'ok';
}

export interface RelayHandlers {
  onMessage(payload: unknown): void;
  /** up = subscribed and able to send; down = lost (the library rejoins by itself) */
  onStatus(status: 'up' | 'down'): void;
  /** presence keys that currently host this room; never called without presence (mock) */
  onHosts?(hostKeys: string[]): void;
}

export interface Relay {
  send(w: Wire): void;
  /** announce this tab as the room's host (safe to call again after a rejoin) */
  trackHost(): void;
  close(): void;
}

export function roomTopic(code: string): string {
  return `tabletop:mensch:${code}`;
}

let client: Promise<SupabaseClient> | null = null;

/** Created on first use (and code-split): the landing page never loads Supabase. */
function getClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(URL_ENV, KEY_ENV, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 30 } },
    }),
  );
  return client;
}

/** Join the room's channel. `presenceKey` identifies this tab in presence. */
export async function openRelay(code: string, presenceKey: string, h: RelayHandlers): Promise<Relay> {
  if (MOCK) return openMockRelay(code, h);
  const sb = await getClient();
  const topic = roomTopic(code);
  // supabase.channel() hands back an existing channel with the same topic: drop a leftover first
  for (const c of sb.getChannels()) if (c.topic === `realtime:${topic}`) await sb.removeChannel(c);

  const ch: RealtimeChannel = sb.channel(topic, {
    config: { broadcast: { self: false, ack: false }, presence: { key: presenceKey, enabled: true } },
  });
  let up = false;
  let closed = false;
  let hosting = false;

  ch.on('broadcast', { event: EVENT }, ({ payload }) => {
    if (!closed) h.onMessage(payload);
  });
  ch.on('presence', { event: 'sync' }, () => {
    if (closed || !h.onHosts) return;
    const state = ch.presenceState<{ role?: string }>();
    h.onHosts(Object.keys(state).filter((k) => state[k].some((m) => m.role === 'host')));
  });
  ch.subscribe((status) => {
    if (closed) return;
    if (status === 'SUBSCRIBED') {
      up = true;
      if (hosting) void ch.track({ role: 'host' }).catch(() => {});
      h.onStatus('up');
    } else if (up) {
      up = false;
      h.onStatus('down');
    }
  });

  return {
    send(w) {
      // before SUBSCRIBED supabase would fall back to a REST call: just drop it, callers retry
      if (up && !closed) void ch.send({ type: 'broadcast', event: EVENT, payload: w }).catch(() => {});
    },
    trackHost() {
      hosting = true;
      if (up && !closed) void ch.track({ role: 'host' }).catch(() => {});
    },
    close() {
      if (closed) return;
      closed = true;
      up = false;
      void sb.removeChannel(ch).catch(() => {});
    },
  };
}

/** Dev only: same-origin tabs talk through BroadcastChannel. No presence, so no host detection. */
function openMockRelay(code: string, h: RelayHandlers): Relay {
  const bc = new BroadcastChannel(roomTopic(code));
  let closed = false;
  bc.onmessage = (e) => {
    if (!closed) h.onMessage(e.data);
  };
  setTimeout(() => {
    if (!closed) h.onStatus('up');
  }, 50);
  return {
    send(w) {
      if (!closed) bc.postMessage(w);
    },
    trackHost() {},
    close() {
      closed = true;
      bc.close();
    },
  };
}
