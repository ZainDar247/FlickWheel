/** What several looks draw in the same way: an item's symbol with its name, and the words in the middle. */
import type { Engine } from "./engine";
import { showsName, symbol, type RingItem } from "./items";
import { esc, f1, iconG, lines, pol, wrap } from "./kit";
import { inkOn, plain } from "./palette";

/** With more items than this, only the symbols fit; the name is in the middle. */
export const NAMED = 9;

/** Symbol and name below each other, centred on 0,0. `w`: room for the name; `size`: of the name; `icon`: of the symbol. */
export function face(E: Engine, it: RingItem, { w, size, font, icon, sw, n = 2 }: { w: number; size: number; font: string; icon: number; sw: number; n?: number }): string {
  const c = E.c, s = icon * (c.iconSize / 100), px = size * (c.textSize / 100), line = sw * (c.iconStroke / 100), fits = E.items.length <= NAMED;
  const sym = symbol(it, s, line, E.images), named = fits && (showsName(it) || !sym);
  if (!named) return sym || symbol(it, s, line, E.images, true);
  const ls = wrap(it.label, w, `${c.weight} ${px}px ${font}`, n), high = ls.length * px * 1.04, all = sym ? s + 3 + high : high;
  return `${sym ? `<g transform="translate(0 ${f1(-all / 2 + s / 2)})">${sym}</g>` : ""}<text class="nm" text-anchor="middle">${lines(ls, all / 2 - high + px * 0.84, px, 1.04)}</text>`;
}

/** An item with a colour of its own: that colour, and what can be read on it. */
export const own = (it: RingItem) => (it.color ? ` style="--own:${esc(it.color)};--oi:${inkOn(plain(it.color))}"` : "");

/** The middle: the item in use, the folder you are in, or a cross. */
export function words(E: Engine, { w, size, sub, font, err = "Didn’t open", empty = "Nothing in here yet" }: { w: number; size: number; sub: number; font: string; err?: string; empty?: string }): string {
  const ct = E.c.centreText / 100, a = size * ct, b = sub * ct, it = E.hl === null ? undefined : E.items[E.hl];
  const put = (top: string, low: string, cls = "") => {
    const l = wrap(top, w, `700 ${a}px ${font}`, 2), s = low ? wrap(low, w - 4, `400 ${b}px ${font}`, cls ? 3 : 2) : [], y = -((l.length * a * 1.05 + s.length * b * 1.12) / 2) + a * 0.84;
    return `<text class="h1${cls}" text-anchor="middle">${lines(l, y, a, 1.05)}</text><text class="h2" text-anchor="middle">${lines(s, y + l.length * a * 1.05 + 1, b, 1.12)}</text>`;
  };
  if (E.err) return put(err, E.err, " er");
  if (it) return put(it.label, E.c.details ? it.sub : "");
  if (E.folder) return put(E.folder.label ?? E.folder.id, E.folder.children!.length ? "Click to go back" : empty);
  return `<g class="h2">${iconG("X", 20, 1.8)}</g>`;
}

/** Where the pointer is, in the ring's own measure; with the keyboard, at `r` in the direction of the item. Nowhere while it is in the middle. */
export function aim(E: Engine, r: number): [number, number] | null {
  if (E.source === "keys") return E.hl === null ? null : pol(r, E.ang(E.hl));
  return Math.hypot(E.dx, E.dy) < 12 ? null : [E.dx, E.dy];
}
