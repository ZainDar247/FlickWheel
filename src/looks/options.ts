/** What can be changed about a ring. The list is in options.json, which the command line uses as well. */
import type { LookId } from "../lib/looks";
import type { ThemeConfig } from "../lib/types";
import list from "./options.json";

export type Value = string | number | boolean;
export interface Option {
  key: string; group: string; type: "color" | "range" | "choice" | "toggle";
  label: string;
  /** Another name for it on some looks. */
  labels?: Partial<Record<LookId, string>>;
  /** Only these looks have it; all of them when left out. */
  looks?: LookId[];
  min?: number; max?: number; step?: number; unit?: string;
  choices?: Record<string, string>;
  /** Colours have none: the look decides. */
  default?: Value;
  defaults?: Partial<Record<LookId, Value>>;
}
export const OPTIONS = list.options as unknown as Option[];
export const GROUPS = list.groups;
export const COLOUR_SETS = list.sets as { id: string; label: string; colours: Record<string, string> }[];

export const optionsFor = (look: LookId) => OPTIONS.filter((o) => !o.looks || o.looks.includes(look));
export const labelFor = (o: Option, look: LookId) => o.labels?.[look] ?? o.label;
export const defaultFor = (o: Option, look: LookId) => o.defaults?.[look] ?? o.default;

/** Every option of a look, with the user's choices filled in. What doesn't fit (a typo, a value out of range) is corrected or left out. */
export interface Custom {
  ring?: string; centre?: string; text?: string; accent?: string; border?: string; dial?: string; keys?: string;
  vivid: number; centreSize: number; ringWidth: number; gap: number; corner: number; borderWidth: number; rotation: number;
  show: "item" | "both" | "icons" | "names"; iconSize: number; iconStroke: number; folderMarks: boolean;
  font: string; textSize: number; centreText: number; weight: number; capitals: boolean; details: boolean; idle: "time" | "date" | "nothing";
  opacity: number; shadow: number; speed: number; line: number; lamps: boolean; ticks: boolean; pull: number; shine: number;
}
export function resolveCustom(theme: Partial<ThemeConfig> | undefined, look: LookId): Custom {
  const own = theme?.custom?.[look] ?? {}, out: Record<string, Value | undefined> = {};
  for (const o of OPTIONS) {
    const v = own[o.key], d = defaultFor(o, look), here = !o.looks || o.looks.includes(look);
    if (!here) out[o.key] = d;
    else if (o.type === "color") out[o.key] = typeof v === "string" && v.trim() ? v.trim() : undefined;
    else if (o.type === "range") out[o.key] = typeof v === "number" && Number.isFinite(v) ? Math.min(o.max!, Math.max(o.min!, v)) : d;
    else if (o.type === "toggle") out[o.key] = typeof v === "boolean" ? v : d;
    else out[o.key] = typeof v === "string" && v in o.choices! ? v : d;
  }
  // earlier versions had one highlight colour for all looks
  out.accent ??= typeof theme?.accent === "string" && ["quiet", "detent", "ferro"].includes(look) ? theme.accent : undefined;
  return out as unknown as Custom;
}

/** A style sheet's font-family for the chosen typeface; undefined for the look's own. */
export const FAMILIES: Record<string, string> = {
  segoe: "'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif", barlow: "'Barlow Semi',sans-serif", archivo: "Archivo,sans-serif",
  bricolage: "Bricolage,sans-serif", rubik: "Rubik,sans-serif", georgia: "Georgia,serif", consolas: "Consolas,monospace",
  grenze: "Grenze,serif", jersey: "Jersey,monospace", marcellus: "Marcellus,serif", redhat: "'Red Hat',sans-serif", b612: "B612,sans-serif", kaisei: "Kaisei,serif",
  sharetech: "'Share Tech',monospace", jost: "Jost,sans-serif", grandstander: "Grandstander,sans-serif",
};
