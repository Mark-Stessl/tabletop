// An invite link always opens a new browser tab. If Tabletop is already open in another one, that tab
// takes the invitation and the new one closes itself (or says where it went, if the browser won't let it).

import { loadSession, getUrlRoom, ROOM_CODE_RE, setUrlRoom } from './session';

export interface Invitation {
  code: string;
  /** fingerprint of the host, from the link */
  k?: string;
}

/** taken: the other tab shows it; inside: the other tab already sits in this very room */
export type Handover = 'taken' | 'inside';

type Note =
  | { t: 'ask'; id: string; code: string }
  | { t: 'here'; id: string; tab: string; seen: number; inside: boolean }
  | { t: 'take'; id: string; tab: string; code: string; k?: string }
  | { t: 'ok'; id: string };

const CHANNEL = 'tabletop.invite';
const LOCK = 'tabletop.tab';
/** how long the open tabs have to answer; a tab the browser has put to sleep doesn't, and then all stays as it was */
const ANSWER_MS = 250;
const uid = () => Math.random().toString(36).slice(2);

const key = () => {
  const k = new URLSearchParams(location.search).get('k');
  return k && /^[A-Za-z0-9_-]{16}$/.test(k) ? k : undefined;
};

/** is Tabletop open in another tab? (each holds a shared lock, so a lone tab need not wait for answers) */
async function others(): Promise<boolean> {
  try {
    return !!(await navigator.locks.query()).held?.some((l) => l.name === LOCK);
  } catch {
    return typeof BroadcastChannel !== 'undefined';
  }
}

/** Offers the invite link this tab was opened with to a tab that is already open. Null: nobody took it. */
export async function handOver(): Promise<Handover | null> {
  const code = getUrlRoom();
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  // a reload, "back" or a tab with a seat of its own is no fresh link
  if (!code || loadSession() || (nav && nav.type !== 'navigate') || typeof BroadcastChannel === 'undefined' || !(await others())) return null;
  const bc = new BroadcastChannel(CHANNEL);
  const id = uid();
  const k = key();
  const answers: Extract<Note, { t: 'here' }>[] = [];
  let taken = () => {};
  const ok = new Promise<boolean>((done) => {
    taken = () => done(true);
    setTimeout(() => done(false), ANSWER_MS * 3);
  });
  bc.onmessage = (e: MessageEvent<Note>) => {
    if (e.data.id !== id) return;
    if (e.data.t === 'here') answers.push(e.data);
    if (e.data.t === 'ok') taken();
  };
  bc.postMessage({ t: 'ask', id, code } satisfies Note);
  await new Promise((r) => setTimeout(r, ANSWER_MS));
  try {
    if (answers.some((a) => a.inside)) return 'inside';
    // the tab you looked at last
    const best = answers.sort((a, b) => b.seen - a.seen)[0];
    if (!best) return null;
    bc.postMessage({ t: 'take', id, tab: best.tab, code, ...(k && { k }) } satisfies Note);
    return (await ok) ? 'taken' : null;
  } finally {
    bc.close();
  }
}

/** From now on this tab takes invitations that arrive in a new one. */
export function takeInvitations(roomNow: () => string | null, onInvite: (inv: Invitation) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const tab = uid();
  let seen = Date.now();
  const look = () => {
    if (!document.hidden) seen = Date.now();
  };
  document.addEventListener('visibilitychange', look);
  window.addEventListener('focus', look);
  const bc = new BroadcastChannel(CHANNEL);
  bc.onmessage = ({ data }: MessageEvent<Note>) => {
    if (data.t === 'ask') bc.postMessage({ t: 'here', id: data.id, tab, seen, inside: roomNow() === data.code } satisfies Note);
    if (data.t === 'take' && data.tab === tab && ROOM_CODE_RE.test(data.code)) {
      bc.postMessage({ t: 'ok', id: data.id } satisfies Note);
      onInvite({ code: data.code, ...(data.k && { k: data.k }) });
    }
  };
  const stop = new AbortController();
  navigator.locks?.request(LOCK, { mode: 'shared', signal: stop.signal }, () => new Promise<void>((r) => stop.signal.addEventListener('abort', () => r()))).catch(() => undefined);
  return () => {
    stop.abort();
    bc.close();
    document.removeEventListener('visibilitychange', look);
    window.removeEventListener('focus', look);
  };
}

/** Puts the invitation into the address bar, as if this tab had opened the link. */
export function openInvitation({ code, k }: Invitation) {
  setUrlRoom(null);
  const url = new URL(location.href);
  url.searchParams.set('room', code);
  if (k) url.searchParams.set('k', k);
  history.replaceState(history.state, '', url);
}

/** The tab's title blinks until you look at it: a page may not bring its own tab to the front. */
export function blinkTitle(text: string): () => void {
  if (!document.hidden) return () => {};
  const title = document.title;
  let on = false;
  const flip = () => {
    on = !on;
    document.title = on ? text : title;
  };
  flip();
  const id = setInterval(flip, 1000);
  const stop = () => {
    clearInterval(id);
    document.title = title;
    document.removeEventListener('visibilitychange', look);
  };
  const look = () => {
    if (!document.hidden) stop();
  };
  document.addEventListener('visibilitychange', look);
  return stop;
}
