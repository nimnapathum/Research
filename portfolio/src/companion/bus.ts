/**
 * A tiny event bus so any page can make the companion react, without importing three.js.
 * Pages call `buddy.emit(...)`; the lazily loaded companion subscribes when it mounts.
 */

export type Mood = 'idle' | 'confident' | 'happy' | 'focused' | 'thinking' | 'excited' | 'sleepy' | 'surprised' | 'confused' | 'angry';

export type BuddyEvent =
  | { type: 'route'; path: string }
  | { type: 'poke' }
  | { type: 'copied' }
  | { type: 'sent' }
  | { type: 'hoverProject'; title: string }
  | { type: 'bottom' };

type Listener = (e: BuddyEvent) => void;
const listeners = new Set<Listener>();

export const buddy = {
  emit(e: BuddyEvent) {
    listeners.forEach((l) => l(e));
  },
  on(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

/* Preferences: per visitor conveniences only, so storage failures are ignored. */
const KEY = 'buddy-prefs-v1';
export type Prefs = { sound: boolean; visible: boolean };
export function readPrefs(): Prefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { sound: v.sound === true, visible: v.visible !== false };
  } catch {
    return { sound: false, visible: true };
  }
}
export function writePrefs(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode or blocked storage: keep the in-memory value */
  }
}
