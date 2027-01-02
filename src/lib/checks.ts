import known from "./shortcuts.json";
import type { NodeT, Trigger } from "./types";

/** Things that load fine but are almost certainly a mistake. The CLI applies the same rules (Shortcut.cs, ConfigLint.cs). */

const MODIFIERS: Record<string, string> = {
  ctrl: "ctrl", control: "ctrl", commandorcontrol: "ctrl", cmdorctrl: "ctrl", shift: "shift", alt: "alt", option: "alt",
  win: "win", super: "win", meta: "win", cmd: "win", command: "win",
};

function split(shortcut: string) {
  const parts = shortcut.split("+").map((p) => p.trim().toLowerCase()).filter(Boolean);
  const mods = new Set(parts.filter((p) => p in MODIFIERS).map((p) => MODIFIERS[p]));
  const key = (parts.find((p) => !(p in MODIFIERS)) ?? "").replace(/^(key|digit)(?=.$)/, "");
  return { mods, key };
}

/** A key people type or edit with, and no Ctrl, Alt or Win: as a trigger it would stop working in every other program. */
export function takesOverTyping(shortcut: string): boolean {
  const { mods, key } = split(shortcut);
  if (!key || mods.has("ctrl") || mods.has("alt") || mods.has("win")) return false;
  return !/^(f\d{1,2}|capslock|printscreen|pause|insert|ins)$/.test(key);
}

const same = (t: Trigger) => {
  if (t.type === "mouse") return `mouse:${t.button}`;
  const { mods, key } = split(t.shortcut);
  return `key:${[...mods].sort().join("+")}+${key}`;
};

/** The first trigger that repeats an earlier one, or null. */
export function duplicateTrigger(list: Trigger[]): Trigger | null {
  const seen = new Set<string>();
  for (const t of list) {
    if (seen.has(same(t))) return t;
    seen.add(same(t));
  }
  return null;
}

const id = (shortcut: string) => { const { mods, key } = split(shortcut); return [...mods].sort().join("+") + "+" + ({ del: "delete", esc: "escape", arrowleft: "left", arrowright: "right" }[key] ?? key); };
const CLASHES = new Map<string, string>([
  ...Object.entries(known.never).map(([k, why]): [string, string] => [id(k), `${k} will not open the ring: ${why}.`]),
  ...Object.entries(known.used).map(([k, what]): [string, string] => [id(k), `${k} is “${what}” in Windows or most programs, and stops working there. Better pick another one.`]),
]);
/** What Windows or nearly every program uses this shortcut for, or null (shortcuts.json, which the CLI reads too). */
export const clash = (shortcut: string): string | null => CLASHES.get(id(shortcut)) ?? null;

/** What an item still needs before it can do anything, or null if it is complete. */
export function missing(n: NodeT): string | null {
  if (Array.isArray(n.children)) return null;
  const a = n.action;
  if (!a) return "choose what it does";
  switch (a.type) {
    case "open": return a.path.trim() ? null : "choose a file, folder or app";
    case "rdp": return a.file.trim() ? null : "choose an .rdp file";
    case "run": return a.command.trim() ? null : a.terminal ? "enter a command" : "choose a program";
    case "url": return /^(https?:\/\/)?$/.test(a.url.trim()) ? "enter an address" : null;
    case "keys": return a.keys.trim() ? null : "record the shortcut to press";
    case "paste": return a.text || a.images?.length ? null : "enter a text or add a picture";
    case "several": return a.steps.length ? null : "add what it opens";
    case "settings": case "close-stuck": return null;
  }
}

/** Kinds that work as they are: there is nothing to choose. */
export const needsTarget = (n: NodeT) => n.action?.type !== "settings" && n.action?.type !== "close-stuck";

export function unfinished(menu: NodeT[]): NodeT[] {
  return menu.flatMap((n) => [...(missing(n) ? [n] : []), ...(n.children ? unfinished(n.children) : [])]);
}

/** A short non-alphanumeric string (an emoji) is drawn as text; an unknown icon *name* is ignored. */
export const isEmoji = (v?: string) => !!v && [...v].length <= 4 && !/^[A-Za-z0-9_-]+$/.test(v);
