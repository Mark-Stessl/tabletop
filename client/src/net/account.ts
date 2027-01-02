// Optional accounts: Google sign-in through Supabase Auth. No passwords anywhere.
//
// Security rests on the database rules in supabase/accounts.sql, never on this file: the anon key
// is public. Sign-in uses PKCE (the code in the return URL works once and only in the browser that
// started it), refresh tokens rotate, and "Abmelden" ends the session on the server for every device.
//
// The button only shows once Google is switched on in the Supabase project, and the Supabase
// library is only loaded when somebody is signed in or is signing in.

import { useSyncExternalStore } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { saveName } from './session';
import { subscribeSound, soundSettings, takeSoundSettings } from '../audio/sound';

const URL_ENV: string = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const KEY_ENV: string = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
const STORAGE_KEY = 'tabletop.auth';
const NAME_LIMIT = 16;

export type Account = { status: 'off' } | { status: 'out' } | { status: 'in'; id: string; email: string; name: string; avatar: number; color: number; coins: number; /** bought figures (avatar indexes) */ owned: number[]; /** bought colours */ colors: number[];
  /** the dice skin I wear, the ones I own, and the games that keep their own die */ dice: number; ownDice: number[]; diceOff: string[]; /** the database knows dice skins */ diceReady: boolean;
  /** the title worn (0: none), the ones bought, and whether the database knows titles */ title: number; ownTitles: number[]; titleReady: boolean };

let state: Account = { status: 'off' };
const listeners = new Set<() => void>();
function set(next: Account) {
  state = next;
  listeners.forEach((l) => l());
}

export function useAccount(): Account {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void start();
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** A profile name as the database accepts it, or '' if nothing is left. */
export function cleanName(raw: string): string {
  return raw.replace(/\p{Cc}/gu, '').trim().slice(0, NAME_LIMIT).trim();
}

let client: Promise<SupabaseClient> | null = null;
function getClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) => {
    const sb = createClient(URL_ENV, KEY_ENV, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: STORAGE_KEY },
    });
    sb.auth.onAuthStateChange((_event, session) => {
      // database calls inside this callback would deadlock the auth library
      setTimeout(() => void apply(sb, session?.user ?? null), 0);
    });
    return sb;
  });
  return client;
}

/** the signed-in client, for everything else that belongs to the account (net/friends) */
export const accountClient = getClient;

async function apply(sb: SupabaseClient, user: User | null) {
  if (!user) return set({ status: 'out' });
  if (state.status === 'in' && state.id === user.id) return; // token refresh
  const email = user.email ?? '';
  // '*' so a database without the newer columns still returns the name
  const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle<{ name: string; avatar?: number; color?: number; coins?: number; dice?: number; dice_off?: string[]; title?: number }>();
  let name = data?.name ?? '';
  if (!name && !error) {
    // first sign-in: keep the name already typed on this device, else the first name from Google
    const google = String(user.user_metadata?.full_name ?? '').split(' ')[0] ?? '';
    name = cleanName(localName() || google) || 'Spieler';
    await sb.from('profiles').insert({ id: user.id, name });
  }
  let row = data;
  // a new row: read what the database put into it
  if (!row && !error) row = (await sb.from('profiles').select('*').eq('id', user.id).maybeSingle<NonNullable<typeof data>>()).data;
  if (name) saveName(name);
  // a database without the shop (supabase/shop.sql) has no purchases table: nothing is owned then
  const bought = await sb.from('purchases').select('kind, idx');
  const mine = (kind: string) => (bought.data ?? []).filter((r: { kind: string }) => r.kind === kind).map((r: { idx: number }) => r.idx);
  set({ status: 'in', id: user.id, email, name, title: row?.title ?? 0, ownTitles: mine('title'), titleReady: row?.title !== undefined, avatar: row?.avatar ?? 0, color: row?.color ?? 0, coins: row?.coins ?? 0, owned: mine('avatar'), colors: mine('color'), dice: row?.dice ?? 0, ownDice: mine('dice'), diceOff: row?.dice_off ?? [], diceReady: row?.dice !== undefined && !bought.error });
  void syncSound(sb, user.id).then(() => (soundWatched ||= (subscribeSound(keepSound), true)), () => undefined);
}
let soundWatched = false;

/** Volumes and what is switched off live in the account's own user data, so they follow to every device. */
let soundKept = '';
let soundTimer: ReturnType<typeof setTimeout> | undefined;
async function syncSound(sb: SupabaseClient, id: string) {
  // the stored session may be old: ask for what the account says now
  const { data } = await sb.auth.getUser();
  if (data.user?.id !== id || state.status !== 'in' || state.id !== id) return;
  const kept: unknown = data.user.user_metadata?.sound;
  if (kept) takeSoundSettings(kept);
  soundKept = kept ? JSON.stringify(soundSettings()) : '';
  keepSound();
}
function keepSound() {
  clearTimeout(soundTimer);
  // a slider is pulled through many values: only where it stops is saved
  soundTimer = setTimeout(async () => {
    const sound = soundSettings(), text = JSON.stringify(sound);
    if (state.status !== 'in' || text === soundKept) return;
    soundKept = text;
    const { error } = await (await getClient()).auth.updateUser({ data: { sound } });
    if (error) soundKept = '';
  }, 1200);
}

function localName(): string {
  try {
    return localStorage.getItem('tabletop.name') ?? '';
  } catch {
    return '';
  }
}

let started = false;
async function start() {
  if (started || !URL_ENV || !KEY_ENV || URL_ENV === 'mock') return;
  started = true;
  const url = new URL(location.href);
  const returning = url.searchParams.has('code') || url.searchParams.has('error_description');
  let stored = false;
  try {
    stored = localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return; // no storage, no accounts
  }
  if (url.searchParams.has('error_description')) {
    toast.error('Anmelden abgebrochen');
    for (const k of ['error', 'error_code', 'error_description']) url.searchParams.delete(k);
    history.replaceState(history.state, '', url);
  }
  try {
    if (!stored && !returning) {
      const res = await fetch(`${URL_ENV}/auth/v1/settings`, { headers: { apikey: KEY_ENV } });
      const settings = (await res.json()) as { external?: { google?: boolean } };
      if (settings.external?.google === true) set({ status: 'out' });
      return;
    }
    set({ status: 'out' });
    const sb = await getClient();
    const { data } = await sb.auth.getSession();
    await apply(sb, data.session?.user ?? null);
  } catch {
    /* offline or Supabase down: play as a guest */
  }
}

export async function signInWithGoogle() {
  const sb = await getClient();
  const back = new URL(location.href);
  back.hash = '';
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: back.toString(), queryParams: { prompt: 'select_account' } },
  });
  if (error) toast.error('Anmelden hat nicht geklappt');
}

/** Ends the session on the server (all devices), then forgets it here. */
export async function signOut() {
  const sb = await getClient();
  const { error } = await sb.auth.signOut({ scope: 'global' });
  if (error) await sb.auth.signOut({ scope: 'local' });
  set({ status: 'out' });
}

export async function deleteAccount() {
  const sb = await getClient();
  const { error } = await sb.rpc('delete_my_account');
  if (error) return void toast.error('Konto konnte nicht gelöscht werden');
  await sb.auth.signOut({ scope: 'local' });
  set({ status: 'out' });
  toast.success('Konto gelöscht');
}

/** The name field doubles as the profile name: store it when the player uses it. */
export async function saveProfileName(raw: string) {
  const name = cleanName(raw);
  const me = state;
  if (me.status !== 'in' || !name || name === me.name) return;
  const sb = await getClient();
  const { error } = await sb.from('profiles').update({ name }).eq('id', me.id);
  if (!error && state.status === 'in') set({ ...state, name });
}

/** Tells the database that a match began with me at this seat. */
export async function coinsStart(match: string, seat: string, game?: string) {
  if (state.status !== 'in') return;
  const sb = await getClient();
  await sb.rpc('coins_start', { p_match: match, p_seat: seat, ...(game ? { p_game: game } : {}) });
}

/** Reports the final places; the database answers with my coins for this match (0 if none). */
export async function coinsReport(match: string, places: [string, number, boolean][]): Promise<number> {
  return payOut('coins_report', match, places);
}

async function payOut(fn: 'coins_report' | 'coins_out', match: string, places: [string, number, boolean][]): Promise<number> {
  if (state.status !== 'in') return 0;
  const sb = await getClient();
  const { data, error } = await sb.rpc(fn, { p_match: match, p_result: places });
  if (error || typeof data !== 'number' || data <= 0) return 0;
  const me = await sb.from('profiles').select('coins').eq('id', state.id).maybeSingle<{ coins: number }>();
  if (me.data && state.status === 'in') set({ ...state, coins: me.data.coins });
  return data;
}

/** I am out of a running match: my coins for it, paid now and only once. */
export async function coinsOut(match: string, places: [string, number, boolean][]): Promise<number> {
  return payOut('coins_out', match, places);
}

/** Avatar, colour and dice: shown at once, taken back if the database refuses. */
export async function saveLook({ diceOff, ...look }: { avatar?: number; color?: number; dice?: number; title?: number; diceOff?: string[] }) {
  if (state.status !== 'in') return;
  const before = state;
  const patch = diceOff ? { ...look, diceOff } : look;
  set({ ...before, ...patch });
  const sb = await getClient();
  const { error } = await sb.from('profiles').update(diceOff ? { ...look, dice_off: diceOff } : look).eq('id', before.id);
  if (!error) return;
  if (state.status === 'in') set({ ...state, avatar: before.avatar, color: before.color, dice: before.dice, title: before.title, diceOff: before.diceOff });
  toast.error('Konnte nicht gespeichert werden');
}

/** Buy a figure, a colour or a dice skin (the welcome present costs 0). The database takes the price from its own list and the coins in one step; nothing is sent but what it is. */
export async function buy(kind: 'avatar' | 'color' | 'dice' | 'title', index: number): Promise<'ok' | 'poor' | 'failed'> {
  const me = state;
  if (me.status !== 'in') return 'failed';
  const sb = await getClient();
  const { data, error } = await sb.rpc('buy_item', { p_kind: kind, p_idx: index });
  if (error || typeof data !== 'number') return /not enough coins/.test(error?.message ?? '') ? 'poor' : 'failed';
  const list = ({ avatar: 'owned', color: 'colors', dice: 'ownDice', title: 'ownTitles' } as const)[kind];
  if (state.status === 'in') set({ ...state, coins: data, [list]: [...new Set([...state[list], index])] });
  return 'ok';
}
