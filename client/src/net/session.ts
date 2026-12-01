// Small persistence helpers: the rejoin session, the remembered name and the ?room= URL param.

export interface Session {
  code: string;
  playerId: string;
  secret: string;
}

const SESSION_KEY = 'tabletop.session';
const NAME_KEY = 'tabletop.name';

// The active seat lives in sessionStorage (per tab): a reload rejoins, but a second tab never
// grabs the same seat by itself. The last session is mirrored to localStorage only so a fresh
// tab can *offer* "Weiterspielen" on the landing page.

function read(store: () => Storage): Session | null {
  try {
    const raw = store().getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<Session>;
    if (typeof s.code === 'string' && typeof s.playerId === 'string' && typeof s.secret === 'string') {
      return { code: s.code, playerId: s.playerId, secret: s.secret };
    }
  } catch {
    /* ignore broken storage */
  }
  return null;
}

function remove(store: () => Storage) {
  try {
    store().removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/** This tab's active session (auto-rejoined on reload). */
export function loadSession(): Session | null {
  return read(() => sessionStorage);
}

/** The last session of any tab on this device: only ever offered, never auto-joined. */
export function loadLastSession(): Session | null {
  return read(() => localStorage);
}

export function saveSession(s: Session) {
  const raw = JSON.stringify(s);
  try {
    sessionStorage.setItem(SESSION_KEY, raw);
  } catch {
    /* private mode etc. */
  }
  try {
    localStorage.setItem(SESSION_KEY, raw);
  } catch {
    /* private mode etc. */
  }
}

/** Forget this tab's session, and the device-wide one too when it is the same seat (or none given). */
export function clearSession(s?: Session | null) {
  remove(() => sessionStorage);
  const last = loadLastSession();
  if (last && (!s || (last.code === s.code && last.playerId === s.playerId))) remove(() => localStorage);
}

/** Hide the "Weiterspielen" offer without touching this tab. */
export function dismissLastSession() {
  remove(() => localStorage);
}

export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}

export const ROOM_CODE_RE = /^[A-Z]{4,5}$/;

/** Room code from `?room=KQZT`, uppercased, or null. */
export function getUrlRoom(): string | null {
  const v = new URLSearchParams(location.search).get('room')?.trim().toUpperCase() ?? '';
  return ROOM_CODE_RE.test(v) ? v : null;
}

export function setUrlRoom(code: string | null) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(history.state, '', url);
}

/** Invite link `<site>/?room=CODE` under Vite's base path (e.g. /tabletop/ on GitHub Pages). */
export function roomLink(code: string): string {
  const url = new URL(import.meta.env.BASE_URL, location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}
