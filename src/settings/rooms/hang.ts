/** Where every item hangs in the Mobile room: bars with shapes, and a bar of its own below every folder. */
import type { NodeT } from "../../lib/types";

export interface Hung { n: NodeT; x: number; len: number; i: number; depth: number }
export interface Arm { f: NodeT | null; x: number; depth: number; at: Hung[] }
/** From a shape down to the bar below it, and from the ceiling to the first bar. */
export const BELOW = 146, CEILING = 46;
const LEAST = 41, EDGE = 26;

export function hang(menu: NodeT[], width: number): { arms: Arm[]; w: number; h: number } {
  const full = (l: NodeT[], d: number): number => l.reduce((s, _, i) => s + size(l, i, d), 0);
  /** Room for an item. What hangs below a folder may reach under neighbours that have nothing below them. */
  const size = (l: NodeT[], i: number, d: number): number => {
    const kids = l[i].children, alone = !l[i - 1]?.children && !l[i + 1]?.children;
    return kids ? Math.max(1.15, full(kids, d + 1) * (alone ? (d ? 0.92 : 0.8) : 1) + (alone ? 0 : 0.3)) : 1;
  };
  const total = Math.max(8, full(menu, 0)), w = Math.max(width, total * LEAST + 2 * EDGE), u = (w - 2 * EDGE) / total, arms: Arm[] = [];
  let h = 0;
  const go = (l: NodeT[], x: number, y: number, depth: number, f: NodeT | null) => {
    const wide = full(l, depth) * u, arm: Arm = { f, x, depth, at: [] };
    let c = Math.max(EDGE, Math.min(x - wide / 2, w - wide - EDGE));
    arms.push(arm);
    l.forEach((n, i) => { const z = size(l, i, depth) * u; arm.at.push({ n, x: c + z / 2, len: 30 + (i % 2) * 78, i, depth }); c += z; });
    for (const q of arm.at) { h = Math.max(h, y + q.len + 94); if (q.n.children?.length) go(q.n.children, q.x, y + q.len + BELOW, depth + 1, q.n); }
  };
  go(menu, w / 2, CEILING, 0, null);
  return { arms, w, h };
}
