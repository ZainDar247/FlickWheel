import { z } from "zod";
import { getLook, type LookId } from "./looks";
import type { Value } from "../looks/options";

export type DisplayMode = "text" | "icon" | "image" | "icon+text" | "image+text";
export const DISPLAY_MODES: DisplayMode[] = ["text", "icon", "image", "icon+text", "image+text"];

/** What opens one thing: these can also be in the list of an item that opens several. */
export type OneAction =
  | { type: "open"; path: string }
  | { type: "rdp"; file: string; args?: string[] }
  | { type: "run"; command: string; args?: string[]; cwd?: string; hidden?: boolean; terminal?: boolean; shell?: Shell; keepOpen?: boolean }
  | { type: "url"; url: string };
/** One thing that an item opens together with others: a copy, so it keeps working when the item it came from is changed. */
export interface Step { label?: string; icon?: string; image?: string; action: OneAction }
export type ActionT =
  | OneAction
  | { type: "keys"; keys: string }
  | { type: "paste"; text?: string; images?: string[] }
  | { type: "several"; steps: Step[] }
  | { type: "settings" }
  | { type: "close-stuck" };
export type ActionType = ActionT["type"];
export type Shell = "powershell" | "pwsh" | "cmd";
export const ACTION_TYPES: { type: ActionType; label: string; hint: string }[] = [
  { type: "open", label: "File, folder or app", hint: "Opens it the way a double-click does." },
  { type: "url", label: "Website", hint: "Opens the page in your browser." },
  { type: "rdp", label: "Remote desktop", hint: "Connects with an .rdp file." },
  { type: "run", label: "Program or command", hint: "Starts a program with arguments, or runs a command in a terminal." },
  { type: "keys", label: "Press a shortcut", hint: "Presses it in the program you are working in." },
  { type: "paste", label: "Paste text or pictures", hint: "Puts them where your cursor is, in the program you are working in." },
  { type: "several", label: "Several at once", hint: "Opens everything in its list, one after the other." },
  { type: "settings", label: "These settings", hint: "Opens this window." },
  { type: "close-stuck", label: "Close a stuck program", hint: "Finds programs that stopped responding and asks whether to close them. Anything not saved in them is lost." },
];

export interface NodeT {
  id: string;
  label?: string;
  icon?: string;
  image?: string;
  display?: DisplayMode;
  color?: string;
  children?: NodeT[];
  /** A folder the ring opens in while one of these programs is in front ("excel.exe"). */
  programs?: string[];
  /** In other programs that folder isn't in the ring at all. */
  onlyThere?: boolean;
  action?: ActionT;
}

/** What may be written in config.json under "theme" (all optional). Keys of the "classic" look, which is gone, are ignored. */
export interface ThemeConfig {
  /** How the ring is drawn and moves (see looks.ts). */
  look: LookId;
  /** The design of the Settings window; the same as the ring when left out. */
  settingsLook: LookId;
  /** Light or dark, for the ring and the Settings window. Defaults to what suits the look. */
  mode: "dark" | "light";
  /** The highlight colour for every look that has one; `custom` wins. Kept for configurations of earlier versions. */
  accent: string;
  animation: boolean;
  /** Overall size of the ring (1 = normal). */
  scale: number;
  /** What the user changed about each look; the keys are in looks/options.json. */
  custom: Partial<Record<LookId, Record<string, Value>>>;
}

export interface Theme {
  look: LookId;
  settingsLook: LookId;
  settingsMode: "dark" | "light";
  mode: "dark" | "light";
  animation: boolean;
  scale: number;
}

export interface Behavior {
  dwellMs: number;
  warpCursor: boolean;
  /** When a folder opens, the ring moves to the pointer. Otherwise it stays, and warpCursor says whether the pointer goes back to the middle. */
  moveRing: boolean;
  /** Look for a new version once a day (installed copies only). */
  checkForUpdates: boolean;
  /** Close the ring's window after 10 minutes without use: less memory, but the next opening takes about half a second. */
  saveMemory: boolean;
  /** Look whether the servers of the remote desktops answer while the ring is open, and show it as a light. */
  serverLights: boolean;
  /** "hover": resting on a slice fires it after dwellMs (a click fires it at once). "click": only a click / Enter fires it. */
  activation: "hover" | "click";
}

export type MouseButton = "left" | "right" | "middle" | "back" | "forward";
export type TriggerMode = "press" | "hold";
export type Trigger =
  | { type: "keyboard"; shortcut: string; mode?: TriggerMode; holdMs?: number }
  | { type: "mouse"; button: MouseButton; mode?: TriggerMode; holdMs?: number };

export interface Config {
  version: number;
  /** One trigger, or several (any of them opens the menu — e.g. a shortcut AND a mouse button). */
  trigger: Trigger | Trigger[];
  theme?: Partial<ThemeConfig>;
  behavior?: Partial<Behavior>;
  menu: NodeT[];
}

export function buildTheme(t: Partial<ThemeConfig> = {}): Theme {
  const look = getLook(t.look), settings = t.settingsLook ? getLook(t.settingsLook) : look;
  const modeOf = (l: typeof look) => (t.mode === "dark" || t.mode === "light" ? t.mode : l.mode);
  return {
    look: look.id, settingsLook: settings.id, mode: modeOf(look), settingsMode: modeOf(settings),
    scale: Math.min(1.5, Math.max(0.4, typeof t.scale === "number" ? t.scale : 1)),
    animation: t.animation ?? true,
  };
}

export const triggersOf = (c: Pick<Config, "trigger">): Trigger[] => (Array.isArray(c.trigger) ? c.trigger : [c.trigger]);
/** One trigger is stored as a plain object (the original format); several as an array. */
export const packTriggers = (list: Trigger[]): Trigger | Trigger[] => (list.length === 1 ? list[0] : list);

export const triggerSummary = (c: Pick<Config, "trigger">): string =>
  triggersOf(c).map((t) => (t.type === "keyboard" ? t.shortcut : `the ${t.button} mouse button`)).join(" or ");

export const DEFAULT_BEHAVIOR: Behavior = { dwellMs: 300, warpCursor: true, moveRing: false, checkForUpdates: true, saveMemory: false, serverLights: false, activation: "hover" };

export const resolveTheme = (c: Config): Theme => buildTheme(c.theme);
export const resolveBehavior = (c: Config): Behavior => ({ ...DEFAULT_BEHAVIOR, ...c.behavior });

// ---- validation (loose: unknown keys survive a load/save round-trip) ----
const ONE = [
  z.looseObject({ type: z.literal("open"), path: z.string() }),
  z.looseObject({ type: z.literal("rdp"), file: z.string(), args: z.array(z.string()).optional() }),
  z.looseObject({
    type: z.literal("run"),
    command: z.string(),
    args: z.array(z.string()).optional(),
    cwd: z.string().optional(),
    hidden: z.boolean().optional(),
    terminal: z.boolean().optional(),
    shell: z.enum(["powershell", "pwsh", "cmd"]).optional(),
    keepOpen: z.boolean().optional(),
  }),
  z.looseObject({ type: z.literal("url"), url: z.string() }),
] as const;
const ActionSchema = z.discriminatedUnion("type", [
  ...ONE,
  z.looseObject({ type: z.literal("keys"), keys: z.string() }),
  z.looseObject({ type: z.literal("paste"), text: z.string().optional(), images: z.array(z.string()).optional() }),
  z.looseObject({ type: z.literal("several"), steps: z.array(z.looseObject({ label: z.string().optional(), icon: z.string().optional(), image: z.string().optional(), action: z.discriminatedUnion("type", [...ONE]) })) }),
  z.looseObject({ type: z.literal("settings") }),
  z.looseObject({ type: z.literal("close-stuck") }),
]);

const NodeSchema: z.ZodType<NodeT> = z.lazy(() =>
  z.looseObject({
    id: z.string().min(1),
    label: z.string().optional(),
    icon: z.string().optional(),
    image: z.string().optional(),
    display: z.enum(["text", "icon", "image", "icon+text", "image+text"]).optional(),
    color: z.string().optional(),
    children: z.array(NodeSchema).optional(),
    programs: z.array(z.string()).optional(),
    onlyThere: z.boolean().optional(),
    action: ActionSchema.optional(),
  }),
);

const TriggerSchema = z.discriminatedUnion("type", [
  z.looseObject({
    type: z.literal("keyboard"),
    shortcut: z.string().min(1),
    mode: z.enum(["press", "hold"]).optional(),
    holdMs: z.number().min(0).optional(),
  }),
  z.looseObject({
    type: z.literal("mouse"),
    button: z.enum(["left", "right", "middle", "back", "forward"]),
    mode: z.enum(["press", "hold"]).optional(),
    holdMs: z.number().min(0).optional(),
  }),
]);

export const ConfigSchema: z.ZodType<Config> = z.looseObject({
  version: z.number().default(1),
  trigger: z.union([TriggerSchema, z.array(TriggerSchema).min(1)]),
  theme: z.looseObject({}).optional(),
  behavior: z.looseObject({}).optional(),
  menu: z.array(NodeSchema),
}) as unknown as z.ZodType<Config>;

export type ParseResult = { ok: true; config: Config } | { ok: false; error: string };

export function parseConfig(raw: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: `Not valid JSON: ${(e as Error).message}` };
  }
  const r = ConfigSchema.safeParse(json);
  if (!r.success) {
    const i = r.error.issues[0];
    return { ok: false, error: `${i.path.join(".") || "config"}: ${i.message}` };
  }
  const dup = findDuplicateId(r.data.menu);
  if (dup) return { ok: false, error: `Duplicate menu id "${dup}"` };
  return { ok: true, config: r.data };
}

export function findDuplicateId(menu: NodeT[]): string | null {
  const seen = new Set<string>();
  const walk = (ns: NodeT[]): string | null => {
    for (const n of ns) {
      if (seen.has(n.id)) return n.id;
      seen.add(n.id);
      const d = n.children ? walk(n.children) : null;
      if (d) return d;
    }
    return null;
  };
  return walk(menu);
}
