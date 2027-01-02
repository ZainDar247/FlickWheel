/** Where every item of the menu stands on the star map of the Astrolabe room. */
import type { NodeT } from "../../lib/types";
import { pol, TAU } from "../../looks/kit";

export interface Star { n: NodeT; d: number; x: number; y: number; par: Star | null }
/** The orbits: 1 for the ring, then one per level. A full ring needs more room for its names. */
export const orbit = (menu: NodeT[], d: number) => (Math.max(1, menu.length / 12) - 1) * 104 + ([0, 104, 183, 252][d] ?? 252 + 58 * (d - 3));
/** The angle between two neighbours `d` levels out. */
export const apart = (d: number, n: number) => (d === 1 ? TAU / Math.max(1, n) : Math.min([0, 0, 0.36, 0.3][d] ?? 0.26, 5.4 / Math.max(1, n)));
/** Place the stars: the ring evenly in the middle, and only the folders in `open` unfolded outwards, so names have room. */
export function unfold(menu: NodeT[], open: Set<string>): Star[] {
  const out: Star[] = [];
  const put = (n: NodeT, d: number, a: number, par: Star | null) => {
    const [x, y] = pol(orbit(menu, d), a), s: Star = { n, d, x: x * 1.42, y: y * 0.94, par };
    out.push(s);
    const kids = open.has(n.id) ? n.children ?? [] : [], step = apart(d + 1, kids.length);
    kids.forEach((c, i) => put(c, d + 1, a + (i - (kids.length - 1) / 2) * step, s));
  };
  menu.forEach((n, i) => put(n, 1, (TAU * i) / menu.length, null));
  return out;
}
