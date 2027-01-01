/** Where every item of the menu stands on the star map of the Astrolabe room. */
import type { NodeT } from "../../lib/types";
import { pol, TAU } from "../../looks/kit";

export interface Star { n: NodeT; d: number; x: number; y: number; par: Star | null }
const leaves = (n: NodeT): number => (n.children ? Math.max(1, n.children.reduce((s, c) => s + leaves(c) * 0.62, 0)) : 1);
/** The orbits: 1 for the ring, then one per level. A full ring needs more room for its names. */
export const orbit = (menu: NodeT[], d: number) => (Math.max(1, menu.length / 12) - 1) * 104 + ([0, 104, 183, 252][d] ?? 252 + 58 * (d - 3));
/** Place every star: the ring in the middle, folders branching outwards. */
export function chart(menu: NodeT[]): Star[] {
  const out: Star[] = [], share = (n: NodeT) => 0.55 + leaves(n) * 0.5, total = menu.reduce((s, n) => s + share(n), 0) || 1;
  const put = (n: NodeT, d: number, mid: number, span: number, par: Star | null) => {
    const [x, y] = pol(orbit(menu, d), mid), s: Star = { n, d, x: x * 1.42, y: y * 0.94, par };
    out.push(s);
    const kids = n.children ?? [], sum = kids.reduce((q, c) => q + leaves(c), 0) || 1, spread = Math.min(Math.max(span * 1.08, 0.2), ([0, 0.34, 0.24, 0.18][d] ?? 0.14) * kids.length);
    let b = mid - spread / 2;
    for (const c of kids) { const w = (spread * leaves(c)) / sum; put(c, d + 1, b + w / 2, w, s); b += w; }
  };
  let a = menu.length ? (-TAU * share(menu[0])) / total / 2 : 0;
  for (const n of menu) { const w = (TAU * share(n)) / total; put(n, 1, a + w / 2, w, null); a += w; }
  return out;
}
