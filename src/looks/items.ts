/** What the looks show for a menu item: its symbol, its name, and one line about what choosing it does. */
import { isFolder } from "../lib/menuState";
import type { NodeT } from "../lib/types";
import { isEmoji } from "../lib/checks";
import type { Light } from "../lib/bridge";
import { esc, f1, iconG, iconShapes } from "./kit";

export interface RingItem {
  kind: "node" | "back" | "more" | "add";
  label: string;
  /** What will happen, in a few words. */
  sub: string;
  folder: boolean;
  node?: NodeT;
  icon?: string;
  /** What to show of it, if the ring has a say in that. */
  display?: NodeT["display"];
  /** Whether its server answers, for remote desktops. */
  light?: Light;
  /** A colour the user gave this item. */
  color?: string;
}

const fileName = (p: string) => p.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || p;

export function describe(n: NodeT): string {
  if (isFolder(n)) return n.children!.length ? `Folder, ${n.children!.length} item${n.children!.length > 1 ? "s" : ""}` : "Empty folder";
  const a = n.action;
  switch (a?.type) {
    case undefined: return "Not set up yet";
    case "rdp": return "Remote desktop";
    case "url": try { return new URL(a.url).host.replace(/^www\./, "") || "Website"; } catch { return "Website"; }
    case "open": return /^shell:(?!AppsFolder)/i.test(a.path) ? "Opens the folder" : /^shell:/i.test(a.path) ? "Opens the app" : /\.(exe|lnk|appref-ms)$/i.test(a.path) ? "Opens the app" : `Opens ${fileName(a.path)}`;
    case "run": return a.terminal ? "Runs in a terminal" : "Starts a program";
    case "keys": return a.keys ? `Presses ${a.keys}` : "No shortcut yet";
    case "paste": { const t = a.text?.trim().split("\n")[0], n = a.images?.length ?? 0; return t ? `Pastes “${t.length > 26 ? t.slice(0, 25) + "…" : t}”` : n ? `Pastes ${n > 1 ? `${n} pictures` : "a picture"}` : "Nothing to paste yet"; }
    case "several": return a.steps.length ? `Opens ${a.steps.length} thing${a.steps.length > 1 ? "s" : ""}` : "Nothing in its list yet";
    case "settings": return "Opens Settings";
    case "close-stuck": return "Asks before closing";
  }
}

export const toItem = (n: NodeT): RingItem => ({
  kind: "node", node: n, label: n.label?.trim() || n.id, sub: describe(n), folder: isFolder(n), icon: n.icon, display: n.display ?? (n.image ? "image+text" : "icon+text"),
  color: n.color && CSS.supports("color", n.color) ? n.color : undefined,
});
export const SAYS: Record<Light, string> = { grey: "Checking the server…", green: "Server answers", yellow: "Answers, but some packets get lost", red: "Server doesn’t answer" };
export const BACK: RingItem = { kind: "back", label: "Back", sub: "", folder: false, icon: "Undo2" };
export const ADD: RingItem = { kind: "add", label: "Add items", sub: "Opens Settings", folder: false, icon: "Plus" };
export const more = (page: number, pages: number): RingItem => ({ kind: "more", label: "More", sub: `Page ${page + 1} of ${pages}`, folder: false, icon: "Ellipsis" });

/** Resolves a picture to something an <image> can show, or undefined while it loads or when it can't be read. */
export type Images = (src: string) => string | undefined;

/**
 * The item's symbol, centred on 0,0: picture, icon or emoji. Items shown as text only, or without a usable symbol,
 * give "" – or their first letter with `letter`, for looks whose items are round keys.
 */
export function symbol(it: RingItem, size: number, sw: number, images: Images, letter = false): string {
  const s = picture(it, size, sw, images, letter);
  // at the corner of the symbol; an item that only has a name gets the light by itself
  return s + (s ? lamp(it, size * 0.66, -size * 0.54, Math.max(5.6, size * 0.27)) : lamp(it, 0, 0, Math.max(6, size * 0.3)));
}
/** Whether the item's server answers, as a light. The engine changes its colour when more is known. */
export const lamp = (it: RingItem, x: number, y: number, r: number) => (it.light && it.node ? `<circle class="light" data-light="${esc(it.node.id)}" data-is="${it.light}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"/>` : "");
function picture(it: RingItem, size: number, sw: number, images: Images, letter: boolean): string {
  const d = it.display ?? "icon+text";
  if (d.startsWith("image") && it.node?.image) {
    const url = images(it.node.image), s = size * 1.25;
    if (url) return `<image href="${esc(url)}" x="${f1(-s / 2)}" y="${f1(-s / 2)}" width="${f1(s)}" height="${f1(s)}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  if (d.startsWith("icon") || it.kind !== "node") {
    if (it.icon && iconShapes(it.icon)) return iconG(it.icon, size, sw);
    if (isEmoji(it.icon)) return `<text class="sym" text-anchor="middle" y="${f1(size * 0.34)}" style="font-size:${f1(size * 0.95)}px">${esc(it.icon!)}</text>`;
  }
  return letter ? `<text class="sym" text-anchor="middle" y="${f1(size * 0.34)}" style="font-size:${f1(size * 0.95)}px;font-weight:600;fill:currentColor">${esc([...it.label][0]?.toUpperCase() ?? "?")}</text>` : "";
}
/** Whether the name belongs next to the symbol: "icon only" and "picture only" leave it to the centre. */
export const showsName = (it: RingItem) => it.kind !== "node" || !it.display || it.display.includes("text");
