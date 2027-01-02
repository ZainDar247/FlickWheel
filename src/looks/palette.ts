/** A colour for every place in the menu, for the looks that colour their items: [background, text on it]. */
import type { NodeT } from "../lib/types";
import { isFolder } from "../lib/menuState";

const PALETTE: [string, string][] = [
  ["#d5341b", "#fff"], ["#f6c12b", "#141210"], ["#2148d6", "#fff"], ["#0b7350", "#fff"], ["#f4a3bd", "#141210"], ["#ee7a22", "#141210"],
  ["#8ccbee", "#141210"], ["#56204f", "#fff"], ["#b9d34b", "#141210"], ["#8a4b22", "#fff"], ["#2b9a9a", "#141210"], ["#c7b8f0", "#141210"],
];
function placeOf(menu: NodeT[], id: string, depth = 0): [index: number, depth: number] | null {
  for (let i = 0; i < menu.length; i++) {
    if (menu[i].id === id) return [i, depth];
    const d = isFolder(menu[i]) ? placeOf(menu[i].children!, id, depth + 1) : null;
    if (d) return d;
  }
  return null;
}
export function colourOf(menu: NodeT[], id: string): [string, string] {
  const p = placeOf(menu, id);
  return PALETTE[p ? (p[0] + p[1] * 3) % PALETTE.length : 2];
}
let ctx: CanvasRenderingContext2D | null = null;
/** Any CSS colour as "#rrggbb" or "rgba(…)". */
export function plain(css: string): string {
  ctx ??= document.createElement("canvas").getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillStyle = css;
  return ctx.fillStyle;
}
/** Black or white, whichever reads better on a colour given as "rgb(r, g, b)" or "#rrggbb". */
export function inkOn(css: string): string {
  const h = /^#([0-9a-f]{6})$/i.exec(css.trim());
  const c = h ? [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)) : (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  if (c.length < 3) return "#fff";
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19 ? "#141210" : "#fff";
}

// ---------------- Rose, Quest: other colours for the same places ----------------
/** Stained glass, as [hue, chroma]. */
export const GLASS: [hue: number, chroma: number][] = [[25, 0.17], [255, 0.16], [150, 0.13], [75, 0.15], [310, 0.16], [205, 0.12], [45, 0.16], [280, 0.17], [125, 0.13], [5, 0.17], [225, 0.14], [95, 0.14]];
const place = (menu: NodeT[], id: string, perLevel: number) => { const p = placeOf(menu, id); return p ? p[0] + p[1] * perLevel : 9; };
/** The glass for an item, or number `n` of the glasses. */
export function glassOf(menu: NodeT[], id: string | undefined, n = id ? place(menu, id, 3) : 9): string {
  const [h, c] = GLASS[n % GLASS.length];
  return `oklch(0.75 ${c} ${h})`;
}
const PIXELS = ["#e0503c", "#3d7be0", "#3aa655", "#d99a1c", "#9a5bd0", "#1f9fa8", "#d85f95", "#8a6a48", "#5b6cf0", "#6f9a1f", "#c8642a", "#4c8a8a"];
export const pixelColour = (menu: NodeT[], id: string) => PIXELS[place(menu, id, 4) % PIXELS.length];

// ---------------- Patch, Mobile, Stitch ----------------
/** Cables. */
export const WIRES = ["#ff8a3d", "#36b6ff", "#ffd23f", "#ff5d8f", "#4bd18a", "#b48cff", "#ff6b57", "#3fd6cf", "#d9c5a3", "#8fd14f", "#f59bd0", "#7ea8ff"];
export const wireOf = (menu: NodeT[], id: string) => WIRES[place(menu, id, 3) % WIRES.length];
/** Felt. */
export const FELT = ["#d9573f", "#d4921a", "#4f8f7b", "#3f6fa6", "#c25f86", "#6f9139", "#8b6bb0", "#d0752f", "#34828f", "#a8553f", "#657a8e", "#a67c22"];
export const feltOf = (menu: NodeT[], id: string) => FELT[place(menu, id, 4) % FELT.length];
/** Painted metal: names of the colours in looks.css and rooms.css. Neighbours never have the same one. */
export const PAINTS = ["red", "ink", "yellow", "blue", "white"] as const;
export const paintOf = (menu: NodeT[], id: string) => { const p = placeOf(menu, id) ?? [0, 0]; return PAINTS[(p[0] * 2 + p[1] + (p[0] >= 5 ? 1 : 0)) % 5]; };
/** Where an item stands in its own level. */
export const indexOf = (menu: NodeT[], id: string) => placeOf(menu, id)?.[0] ?? 0;
