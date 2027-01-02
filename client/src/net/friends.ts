// Friends: the list, requests, invitations and player cards. Everything is decided by the functions in
// supabase/friends.sql; the database also says when something changed, over a channel only I may listen to, so
// nobody has to reload. Without those functions `ready` stays false and nothing of this is shown.

import { useSyncExternalStore } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { GameId } from '@tabletop/shared';
import { accountClient } from './account';

export interface Face { name: string; avatar: number; color: number }
export interface Friend extends Face {
  link: string;
  /** in: they asked me, out: I asked them (then without an id) */
  state: 'friend' | 'in' | 'out';
  id: string | null;
  title: number;
  /** the lobby they wait in */
  room: { code: string; game: GameId } | null;
}
export interface FriendInvite extends Face { id: string; code: string; game: GameId }
export interface PlayerCard extends Face {
  id: string;
  title: number;
  state: 'me' | 'friend' | 'in' | 'out' | 'none';
  link: string | null;
  games: { game: GameId; played: number; won: number }[];
  played: number;
  won: number;
  streak: number;
  duel: { played: number; me: number; you: number };
}
export type Asked = 'asked' | 'friends' | 'unknown' | 'self' | 'full' | 'failed';

interface State { ready: boolean; code: string; list: Friend[]; invite: FriendInvite | null }
const EMPTY: State = { ready: false, code: '', list: [], invite: null };
let state = EMPTY;
const listeners = new Set<() => void>();
function set(part: Partial<State>) {
  state = { ...state, ...part };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useFriends = () => useSyncExternalStore(subscribe, () => state);

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T | null> {
  try {
    const { data, error } = await (await accountClient()).rpc(fn, args);
    return error ? null : (data as T);
  } catch {
    return null;
  }
}

let reading: Promise<void> | null = null, again = false;
/** reads the list; asked for while it is being read, it is read once more after that */
export function refreshFriends(): Promise<void> {
  if (reading) {
    again = true;
    return reading;
  }
  const mine = live;
  reading = call<{ code: string; list: Friend[] }>('friends_list').then((d) => {
    reading = null;
    if (d?.code && live === mine) set({ ready: true, code: d.code, list: d.list });
    if (again) {
      again = false;
      return refreshFriends();
    }
  });
  return reading;
}

let live = 0;
/** from now on for this account, until the returned function is called */
export function startFriends(id: string): () => void {
  const mine = ++live;
  let channel: RealtimeChannel | undefined;
  void (async () => {
    await refreshFriends();
    if (live !== mine || !state.ready) return;
    const sb = await accountClient();
    await sb.realtime.setAuth();
    if (live !== mine) return;
    channel = sb
      .channel(`user:${id}`, { config: { private: true } })
      .on('broadcast', { event: 'friends' }, () => void refreshFriends())
      .on('broadcast', { event: 'invite' }, ({ payload }) => {
        const p = payload as FriendInvite;
        if (/^[A-Z]{4}$/.test(p?.code ?? '') && p.name) set({ invite: p });
      })
      // also after a lost connection: whatever was missed is read now
      .subscribe((s) => s === 'SUBSCRIBED' && void refreshFriends());
  })();
  return () => {
    live++;
    if (channel) void accountClient().then((sb) => sb.removeChannel(channel!));
    set(EMPTY);
  };
}

export const dropInvite = () => set({ invite: null });
export const loadCard = (id: string) => call<PlayerCard>('profile_card', { p_id: id });
export async function askFriend(who: { id: string } | { code: string }): Promise<Asked> {
  const r = await call<Asked>('friend_ask', 'id' in who ? { p_id: who.id } : { p_code: who.code });
  await refreshFriends();
  return r ?? 'failed';
}
/** yes or no to a request; no also takes back my own and ends a friendship */
export async function answerFriend(link: string, yes: boolean) {
  await call('friend_answer', { p_link: link, p_yes: yes });
  await refreshFriends();
}
export const inviteFriend = (id: string, code: string, game: GameId) => call<boolean>('friend_invite', { p_id: id, p_code: code, p_game: game });
/** the lobby I wait in, for my friends; null: none any more */
export const waitIn = (code: string | null, game?: GameId) => call('friend_here', code ? { p_code: code, p_game: game } : {});
