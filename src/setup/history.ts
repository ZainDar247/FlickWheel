/** What can be undone: the states before and after the one that shows. */
import { useCallback, useState } from "react";

export interface History<T> { past: T[]; now: T; next: T[]; /** What the last change was about, and when: typing a name is one change, not one per letter. */ last?: { about: string; at: number } }
const MOST = 100, PAUSE = 1200;

export const begin = <T,>(now: T): History<T> => ({ past: [], now, next: [] });
export function change<T>(h: History<T>, to: T, about = "", at = Date.now()): History<T> {
  if (JSON.stringify(to) === JSON.stringify(h.now)) return h; // put down where it was
  const going = !!about && h.last?.about === about && at - h.last.at < PAUSE;
  return { past: going ? h.past : [...h.past, h.now].slice(-MOST), now: to, next: [], last: about ? { about, at } : undefined };
}
export const undone = <T,>(h: History<T>): History<T> => (h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, next: [h.now, ...h.next] } : h);
export const redone = <T,>(h: History<T>): History<T> => (h.next.length ? { past: [...h.past, h.now], now: h.next[0], next: h.next.slice(1) } : h);

export function useHistory<T>(first: T) {
  const [h, setH] = useState(() => begin(first));
  return {
    now: h.now, canUndo: h.past.length > 0, canRedo: h.next.length > 0,
    set: useCallback((to: (now: T) => T, about?: string) => setH((x) => change(x, to(x.now), about)), []),
    /** Change it without a step to undo: for what the setup does by itself. */
    fill: useCallback((to: (now: T) => T) => setH((x) => ({ ...x, now: to(x.now) })), []),
    undo: useCallback(() => setH(undone), []), redo: useCallback(() => setH(redone), []),
  };
}
