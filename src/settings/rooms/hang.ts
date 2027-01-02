/** Where every item hangs in the Mobile room: bars with shapes, and a bar of its own below every folder that is open. */
import type { NodeT } from "../../lib/types";

export interface Hung { n: NodeT; x: number; len: number; i: number; depth: number }
/** `drop`: from its folder down to the bar; `room`: how wide a name may be. */
export interface Arm { f: NodeT | null; x: number; depth: number; at: Hung[]; drop: number; room: number }
/** From the lowest shapes of a bar down to the next bar, and from the ceiling to the first one. */
const BELOW = 112, LOW = 108;
export const CEILING = 46;
const LEAST = 41, EDGE = 26;

/** Only the folders in `open` have their bar out: one below the other, so each has the whole width. */
export function hang(menu: NodeT[], width: number, open: Set<string>): { arms: Arm[]; w: number; h: number } {
  const arms: Arm[] = [];
  const wide = (l: NodeT[]) => Math.max(8, l.length) * LEAST;
  const widest = (l: NodeT[]): number => Math.max(wide(l), ...l.filter((n) => open.has(n.id) && n.children).map((n) => widest(n.children!)));
  const w = Math.max(width, widest(menu) + 2 * EDGE);
  let h = 0;
  const go = (l: NodeT[], x: number, y: number, depth: number, f: NodeT | null, drop = 0) => {
    const u = Math.min(104, (w - 2 * EDGE) / Math.max(8, l.length)), span = l.length * u, c = Math.max(EDGE, Math.min(x - span / 2, w - span - EDGE));
    const arm: Arm = { f, x, depth, drop, room: Math.min(92, 2 * u - 10), at: l.map((n, i) => ({ n, x: c + (i + 0.5) * u, len: 30 + (i % 2) * 78, i, depth })) };
    arms.push(arm);
    for (const q of arm.at) { h = Math.max(h, y + q.len + 94); if (open.has(q.n.id) && q.n.children?.length) go(q.n.children, q.x, y + LOW + BELOW, depth + 1, q.n, LOW + BELOW - q.len); }
  };
  go(menu, w / 2, CEILING, 0, null);
  return { arms, w, h };
}
