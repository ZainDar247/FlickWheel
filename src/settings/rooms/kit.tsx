/** What the rooms share. A room is a Settings window with its own way of working; here is only the logic behind all of them. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { bridge, type SavedVersion, type UpdateState } from "../../lib/bridge";
import { missing } from "../../lib/checks";
import { addNode, canMoveTo, duplicateNode, findNode, locate, mapNode, moveNode, moveTo, outdentNode, pathTo, removeNode, uniqueId, type DropPos } from "../../lib/treeOps";
import { packTriggers, parseConfig, resolveBehavior, resolveTheme, triggersOf, type ActionT, type ActionType, type Behavior, type Config, type MouseButton, type NodeT, type ThemeConfig, type Trigger } from "../../lib/types";
import { isFolder } from "../../lib/menuState";
import { symbol, toItem } from "../../looks/items";
import { motion } from "../../looks/kit";
import { iconByName } from "../../ui/Glyph";
import { useImage } from "../../ui/useImage";
import { AppButton } from "../AppPicker";
import { defaultAction, NodeForm, ofKind, okToEmpty } from "../NodeForm";
import { StepsButton } from "../Steps";
import { KeysInput, PasteEditor, SheetButton } from "../Typing";
import type { Tab } from "../Shell";
import { keyName } from "../Tabs";
import { PathInput } from "../widgets";

export interface RoomProps {
  cfg: Config;
  setCfg: (c: Config) => void;
  tab: Tab;
  setTab: (t: Tab) => void;
  dirty: boolean;
  canUndo: boolean;
  undo: () => void;
  revert: () => void;
  save: () => void;
  /** What the app is called. */
  name: string;
  /** The ? with the how-to guides of this page. */
  help: ReactNode;
  update: UpdateState | null;
  /** The full page of a tab, as the other designs show it. */
  page: (t: Tab) => ReactNode;
}

// ---------------- the menu ----------------
export interface Menu {
  menu: NodeT[];
  sel: string | null;
  node: NodeT | null;
  /** The folder whose contents are on show; null for the ring itself. */
  here: NodeT | null;
  level: NodeT[];
  /** The selected item's own level, and the folder it is in. */
  siblings: NodeT[];
  parent: NodeT | null;
  path: NodeT[];
  pick(id: string | null): void;
  into(id: string): void;
  up(): void;
  add(folder: boolean, to?: string | null): void;
  patch(p: Partial<NodeT>): void;
  act(a: ActionT): void;
  move(dir: -1 | 1): void;
  out(): void;
  copy(): void;
  remove(): void;
  drop(id: string, target: string, pos: DropPos): void;
  more: boolean;
  setMore(on: boolean): void;
}
export function useMenu({ cfg, setCfg }: Pick<RoomProps, "cfg" | "setCfg">): Menu {
  const { menu } = cfg, [sel, setSel] = useState<string | null>(menu[0]?.id ?? null), [hereId, setHere] = useState<string | null>(null), [more, setMore] = useState(false);
  const set = (next: NodeT[]) => setCfg({ ...cfg, menu: next });
  const node = sel ? findNode(menu, sel) : null, loc = node ? locate(menu, node.id) : null, parent = loc?.parent ? findNode(menu, loc.parent) : null;
  const found = hereId ? findNode(menu, hereId) : null, here = found?.children ? found : null;
  // Undo and Revert can take the selected item away
  useEffect(() => { if (!node) { setMore(false); if (sel !== null) setSel(null); } }, [node, sel]);
  return {
    menu, sel, node, here, parent, level: here?.children ?? menu, siblings: parent?.children ?? menu, more, setMore,
    path: here ? [...pathTo(menu, here.id).map((id) => findNode(menu, id)!), here] : [],
    pick: setSel,
    into(id) { const f = findNode(menu, id); if (!f?.children) return; setHere(id); setSel(f.children[0]?.id ?? id); },
    up() { if (!here) return; setHere(locate(menu, here.id)?.parent ?? null); setSel(here.id); },
    add(folder, to = here?.id ?? null) {
      const label = folder ? "New folder" : "New item", n: NodeT = { id: uniqueId(menu, label), label, ...(folder ? { children: [] } : { action: defaultAction("open") }) };
      set(addNode(menu, to, n)); setSel(n.id);
    },
    patch(p) { if (node) set(mapNode(menu, node.id, (n) => ({ ...n, ...p }))); },
    act(action) { if (node) set(mapNode(menu, node.id, (n) => ({ ...n, action }))); },
    move(dir) { if (node) set(moveNode(menu, node.id, dir)); },
    out() { if (!node) return; set(outdentNode(menu, node.id)); setHere(parent ? locate(menu, parent.id)?.parent ?? null : null); },
    copy() { if (!node) return; const r = duplicateNode(menu, node.id); set(r.menu); setSel(r.newId); },
    remove() {
      if (!node || !okToEmpty(node, "Deleting it")) return;
      const l = parent?.children ?? menu, i = l.findIndex((n) => n.id === node.id);
      if (here?.id === node.id) setHere(parent?.id ?? null);
      set(removeNode(menu, node.id));
      setSel((l[i + 1] ?? l[i - 1] ?? parent)?.id ?? null);
    },
    drop(id, target, pos) {
      if (target === "root") { const n = findNode(menu, id); if (n) set(addNode(removeNode(menu, id), null, n)); }
      else if (canMoveTo(menu, id, target, pos)) set(moveTo(menu, id, target, pos));
      setSel(id);
    },
  };
}
export const label = (n: NodeT) => n.label ?? n.id;
export const plural = (n: number, one: string, many = one + "s") => `${n || "no"} ${n === 1 ? one : many}`;
export const KINDS: { type: ActionType; long: string; short: string; icon: string }[] = [
  { type: "open", long: "App, file or folder", short: "App", icon: "FolderOpen" }, { type: "url", long: "Website", short: "Web", icon: "Globe" }, { type: "rdp", long: "Remote desktop", short: "Remote", icon: "Monitor" },
  { type: "run", long: "Program or command", short: "Command", icon: "SquareTerminal" }, { type: "settings", long: "This window", short: "Settings", icon: "Settings" },
  { type: "keys", long: "Press a shortcut", short: "Keys", icon: "Keyboard" }, { type: "paste", long: "Paste text or pictures", short: "Paste", icon: "ClipboardPaste" },
  { type: "several", long: "Several at once", short: "Several", icon: "Layers" },
  { type: "close-stuck", long: "Close a stuck program", short: "Unstick", icon: "OctagonX" },
];
export const kindOf = (n: NodeT) => KINDS.find((k) => k.type === n.action?.type);
/** What an item does, in a few words. */
export const does = (n: NodeT) => (isFolder(n) ? (n.children!.length ? `Folder, ${plural(n.children!.length, "item")}` : "Empty folder") : missing(n) ? "Not finished" : toItem(n).sub);

/** Everything that makes an element stand for an item: a click selects it, and it can be dragged and dropped on. */
export function item(m: Menu, n: NodeT, axis: "x" | "y" = "y") {
  return { "data-drag": n.id, "data-drop": n.id, "data-axis": axis, "data-folder": n.children ? "" : undefined, title: label(n), "aria-current": m.sel === n.id || undefined, onClick: () => m.pick(n.id) };
}
/** The same for a place that isn't an item: dropping there puts it at the end of that folder. */
export const box = (n: NodeT | null) => ({ "data-drop": n?.id ?? "root", "data-axis": "into" });

/** Dragging for a whole room: put `ref` on its element. Items say where they are with item() and box(). */
export function useDrag(m: Menu) {
  const ref = useRef<HTMLDivElement>(null), menu = useRef(m), [ghost, setGhost] = useState<{ n: NodeT; x: number; y: number } | null>(null), stop = useRef<(() => void) | undefined>(undefined);
  menu.current = m;
  useEffect(() => () => stop.current?.(), []);
  const onPointerDown = (e: React.PointerEvent) => {
    const from = (e.target as Element).closest<HTMLElement>("[data-drag]");
    if (e.button !== 0 || !from || (e.target as Element).closest("input, textarea, select")) return;
    const id = from.dataset.drag!, x0 = e.clientX, y0 = e.clientY;
    let on = false, target: { id: string; pos: DropPos } | null = null, lit: Element | null = null;
    const light = (el: Element | null, pos = "") => { lit?.removeAttribute("data-over"); lit = el; el?.setAttribute("data-over", pos); };
    const move = (ev: PointerEvent) => {
      if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; on = true; document.body.classList.add("dragging-row"); }
      const n = findNode(menu.current.menu, id);
      if (!n) return end();
      setGhost({ n, x: ev.clientX, y: ev.clientY });
      const scroll = (document.elementFromPoint(ev.clientX, ev.clientY) as Element | null)?.closest("[data-scroll]");
      if (scroll) { const r = scroll.getBoundingClientRect(); if (ev.clientY < r.top + 30) scroll.scrollTop -= 14; else if (ev.clientY > r.bottom - 30) scroll.scrollTop += 14; }
      const at = document.elementFromPoint(ev.clientX, ev.clientY), over = at?.closest<HTMLElement | SVGElement>("[data-drop]") ?? null, to = over?.dataset.drop;
      target = null;
      if (over && to && ref.current?.contains(over)) {
        const star = over.querySelector(".ht2"), r = (star ?? over).getBoundingClientRect(), k = star && at!.closest("text") ? 0.5 : over.dataset.axis === "x" ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height;
        const pos: DropPos = over.dataset.axis === "into" ? "into" : over.dataset.folder !== undefined && k > 0.27 && k < 0.73 ? "into" : k < 0.5 ? "before" : "after";
        if (to === "root" || canMoveTo(menu.current.menu, id, to, pos)) target = { id: to, pos };
      }
      light(target ? over : null, target?.pos);
    };
    const end = () => { stop.current = undefined; removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", end); removeEventListener("keydown", key, true); light(null); document.body.classList.remove("dragging-row"); setGhost(null); };
    const up = () => {
      const t = target, was = on;
      end();
      if (!was) return;
      const swallow = (c: Event) => { c.stopPropagation(); c.preventDefault(); }; // letting go is not a click
      addEventListener("click", swallow, true);
      setTimeout(() => removeEventListener("click", swallow, true), 0);
      if (t) menu.current.drop(id, t.id, t.pos);
    };
    const key = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopPropagation(); end(); } };
    stop.current = end;
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", end); addEventListener("keydown", key, true);
  };
  const shown = ghost && createPortal(<div className="room-ghost" style={{ transform: `translate(${ghost.x + 10}px, ${ghost.y + 6}px)` }}>{label(ghost.n)}</div>, document.body);
  return { ref, onPointerDown, ghost: shown };
}

// ---------------- editing one item ----------------
/** The item's symbol as HTML. */
export function Sym({ n, size, sw = 1.8 }: { n: NodeT; size: number; sw?: number }) {
  const url = useImage(n.display?.startsWith("icon") ? undefined : n.image), Icon = iconByName(n.icon);
  if (url) return <img src={url} alt="" width={size} height={size} draggable={false} style={{ objectFit: "contain", flex: "none" }} />;
  if (Icon) return <Icon size={size} strokeWidth={sw} className="sym" />;
  return <span className="sym" style={{ fontSize: size * 0.85, lineHeight: 1, width: size, textAlign: "center" }}>{n.icon && !/^[\w-]+$/.test(n.icon) ? n.icon : isFolder(n) ? "▸" : [...label(n)][0]?.toUpperCase()}</span>;
}
/** The item's symbol inside an SVG, centred on 0,0. */
export function SvgSym({ n, size, sw = 1.8 }: { n: NodeT; size: number; sw?: number }) {
  const url = useImage(n.display?.startsWith("icon") ? undefined : n.image);
  return <g dangerouslySetInnerHTML={{ __html: symbol({ ...toItem(n), display: url ? "image" : "icon" }, size, sw, () => url, true) }} />;
}
export const Ic = ({ name, size = 18, sw = 1.9 }: { name: string; size?: number; sw?: number }) => { const I = iconByName(name); return I ? <I size={size} strokeWidth={sw} /> : null; };

export function Name({ m }: { m: Menu }) { return <input className="e-name" aria-label="Name" value={m.node!.label ?? ""} placeholder={m.node!.id} spellCheck={false} onChange={(e) => m.patch({ label: e.target.value || undefined })} />; }
/** The one thing an item needs to do its work. */
export function Target({ m }: { m: Menu }) {
  const a = m.node!.action;
  switch (a?.type) {
    case "open": return <PathInput value={a.path} placeholder="Choose what to open" onChange={(path) => m.act({ ...a, path })}><AppButton node={m.node!} patch={m.patch} /></PathInput>;
    case "rdp": return <PathInput value={a.file} placeholder="Choose an .rdp file" extensions={["rdp"]} title="Choose an .rdp file" onChange={(file) => m.act({ ...a, file })} />;
    case "url": return <input value={a.url} aria-label="Address" spellCheck={false} onChange={(e) => m.act({ ...a, url: e.target.value })} />;
    case "run": return a.terminal ? <input value={a.command} aria-label="Command" placeholder="Type the command" spellCheck={false} onChange={(e) => m.act({ ...a, command: e.target.value })} />
      : <PathInput value={a.command} placeholder="Choose a program" extensions={["exe", "bat", "cmd", "lnk"]} onChange={(command) => m.act({ ...a, command })} />;
    case "keys": return <KeysInput value={a.keys} onChange={(keys) => m.act({ ...a, keys })} />;
    case "paste": return <SheetButton text={toItem(m.node!).sub} title="Text and pictures"><PasteEditor value={a} onChange={(v) => m.act({ type: "paste", ...v })} /></SheetButton>;
    case "several": return <StepsButton steps={a.steps} menu={m.menu} self={m.node!.id} onChange={(steps) => m.act({ ...a, steps })} />;
    default: return null;
  }
}
export function Kinds({ m, children }: { m: Menu; children: (k: (typeof KINDS)[number]) => ReactNode }) {
  const now = m.node!.action?.type;
  return <>{KINDS.map((k) => <button type="button" key={k.type} role="radio" aria-checked={now === k.type} aria-label={k.long} title={k.long} onClick={() => now !== k.type && m.patch(ofKind(m.node!, k.type))}>{children(k)}</button>)}</>;
}
const COMMON = ["NotebookPen", "Globe", "Folder", "EighthNotes", "Mail", "Image", "Calendar", "HardDrive", "Terminal", "Calculator", "Monitor", "Rocket", "Code", "FileText", "ChartPie", "Camera", "BookOpen", "Timer", "MapPin", "MessageCircle", "Palette", "Gamepad2", "Star"];
/** A handful of icons to click; the last place opens all of them. */
export function Icons({ m, size = 19, children }: { m: Menu; size?: number; children?: (name: string) => ReactNode }) {
  const now = m.node!.icon;
  return (
    <>
      {COMMON.map((i) => <button type="button" key={i} aria-label={i} title={i} aria-pressed={now === i && !m.node!.image} onClick={() => m.patch({ icon: i, image: undefined })}>{children ? children(i) : <Ic name={i} size={size} />}</button>)}
      <button type="button" aria-label="All icons, emoji and pictures" title="All icons, emoji and pictures" onClick={() => m.setMore(true)}>{children ? children("Ellipsis") : <Ic name="Ellipsis" size={size} />}</button>
    </>
  );
}
export function Todo({ m }: { m: Menu }) { const t = m.node && missing(m.node); return t ? <p className="room-todo">Not finished yet: {t}.</p> : null; }

/** All options of an item, in a sheet from the side: what a room has no place for is still there. */
export function MoreSheet({ m }: { m: Menu }) {
  const close = useRef<HTMLButtonElement>(null), before = useRef<Element | null>(null), open = m.more && !!m.node;
  useEffect(() => {
    if (!open) return;
    before.current = document.activeElement;
    close.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") m.setMore(false); };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); (before.current as HTMLElement | null)?.focus?.(); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  return createPortal(
    <div className="room-veil" onPointerDown={(e) => e.target === e.currentTarget && m.setMore(false)}>
      <section className="room-sheet" role="dialog" aria-modal="true" aria-label={`All options of ${label(m.node!)}`}>
        <header><h2>{label(m.node!)}</h2><button ref={close} type="button" className="icon-btn" aria-label="Close" title="Close" onClick={() => m.setMore(false)}><X size={18} /></button></header>
        <NodeForm key={m.node!.id} node={m.node!} menu={m.menu} onChange={(n) => m.patch({ children: undefined, action: undefined, icon: undefined, image: undefined, display: undefined, color: undefined, label: undefined, ...n })} />
      </section>
    </div>, document.body);
}

// ---------------- options ----------------
/** What happens to the pointer and the ring when a folder opens. */
export type Enter = "pointer" | "ring" | "none";
export const ENTER: [Enter, string][] = [["pointer", "Pointer goes back to the middle"], ["ring", "Ring comes to the pointer"], ["none", "Nothing moves"]];
export const MICE: [MouseButton | "", string][] = [["", "None"], ["middle", "Wheel"], ["back", "Back"], ["forward", "Forward"]];
export const SWITCHES: { key: "startup" | "animation" | "serverLights" | "saveMemory" | "checkForUpdates"; text: string }[] = [
  { key: "startup", text: "Start with Windows" }, { key: "animation", text: "Animations" }, { key: "serverLights", text: "Show if servers answer" }, { key: "saveMemory", text: "Save memory when idle" }, { key: "checkForUpdates", text: "Look for updates daily" },
];
export function useOptions({ cfg, setCfg }: Pick<RoomProps, "cfg" | "setCfg">) {
  const b = resolveBehavior(cfg), th = resolveTheme(cfg), list = triggersOf(cfg), keyboard = list.find((t) => t.type === "keyboard"), mouse = list.find((t) => t.type === "mouse");
  const behavior = (p: Partial<Behavior>) => setCfg({ ...cfg, behavior: { ...cfg.behavior, ...p } }), theme = (p: Partial<ThemeConfig>) => setCfg({ ...cfg, theme: { ...cfg.theme, ...p } });
  const triggers = (next: Trigger[]) => next.length && setCfg({ ...cfg, trigger: packTriggers(next) });
  const [startup, setStartup] = useState<boolean | null>(null), [problem, setProblem] = useState<string | null>(null), [recording, setRecording] = useState(false);
  useEffect(() => { bridge.getAutostart().then(setStartup).catch((e) => setProblem(String(e))); }, []);
  const hold = list.some((t) => t.mode === "hold"), enter: Enter = b.moveRing ? "ring" : b.warpCursor ? "pointer" : "none";
  const record = (shortcut: string) => triggers(keyboard ? list.map((t) => (t === keyboard ? { ...keyboard, shortcut } : t)) : [{ type: "keyboard", shortcut, mode: hold ? "hold" : "press" }, ...list]);
  const latest = useRef(record);
  latest.current = record;
  useEffect(() => {
    if (!recording) return;
    const h = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === "Escape") return setRecording(false);
      const k = keyName(e);
      if (!k) return;
      latest.current([e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt", e.metaKey && "Super", k].filter(Boolean).join("+"));
      setRecording(false);
    };
    addEventListener("keydown", h, true);
    return () => removeEventListener("keydown", h, true);
  }, [recording]);
  const flags = { startup: !!startup, animation: th.animation, serverLights: b.serverLights, saveMemory: b.saveMemory, checkForUpdates: b.checkForUpdates };
  return {
    rest: b.activation === "hover", setRest: (on: boolean) => behavior({ activation: on ? "hover" : "click" }),
    dwell: b.dwellMs, setDwell: (dwellMs: number) => behavior({ dwellMs }),
    enter, setEnter: (e: Enter) => behavior({ moveRing: e === "ring", warpCursor: e === "pointer" }),
    size: Math.round(th.scale * 100), setSize: (v: number) => theme({ scale: v / 100 }),
    mode: th.settingsMode, setMode: (mode: "dark" | "light") => theme({ mode }),
    flags, flip(k: keyof typeof flags) {
      if (k === "startup") { setProblem(null); bridge.setAutostart(!flags.startup).then(setStartup).catch((e) => setProblem(e instanceof Error ? e.message : String(e))); }
      else if (k === "animation") theme({ animation: !flags.animation }); else behavior({ [k]: !flags[k] });
    },
    /** Starting with Windows couldn't be changed (the reason). */
    problem,
    keys: keyboard ? keyboard.shortcut.split("+").map((k) => k.trim()) : [], recording, record: () => setRecording((r) => !r),
    mouse: (mouse?.button ?? "") as MouseButton | "", setMouse(button: MouseButton | "") {
      if (!button) return triggers(list.filter((t) => t !== mouse));
      triggers(mouse ? list.map((t) => (t === mouse ? { ...mouse, button } : t)) : [...list, { type: "mouse", button, mode: hold ? "hold" : "press" }]);
    },
    hold, setHold: (on: boolean) => triggers(list.map((t) => ({ ...t, mode: on ? "hold" : "press" }))),
    holdMs: list.find((t) => t.mode === "hold")?.holdMs ?? 350, setHoldMs: (holdMs: number) => triggers(list.map((t) => ({ ...t, holdMs }))),
    /** More ways to open the ring than a room shows: one shortcut and one mouse button. */
    others: list.length - (keyboard ? 1 : 0) - (mouse ? 1 : 0), onlyMouse: !keyboard,
  };
}
export type Options = ReturnType<typeof useOptions>;
export function Keys({ o, ask }: { o: Options; ask: string }) { return o.recording ? <em>{ask}</em> : o.keys.length ? <>{o.keys.map((k, i) => <kbd key={i}>{k}</kbd>)}</> : <em>No shortcut</em>; }

interface DialOptions { min: number; max: number; step: number; label: string; text?: string; by?: "turn" | "up" | "along" | "scrub"; from?: number; to?: number }
/** Something to turn, pull or slide: give the props to its element. It works with the arrow keys as well. */
export function useDial<T extends Element>(value: number, set: (v: number) => void, { min, max, step, label: name, text, by = "turn", from = 0, to = Math.PI * 2 }: DialOptions) {
  const el = useRef<T>(null), now = useRef({ value, set });
  now.current = { value, set };
  const fit = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step)), put = (v: number) => { const n = fit(v); if (n !== now.current.value) now.current.set(n); };
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    (el.current as unknown as HTMLElement | null)?.focus?.();
    const v0 = value, x0 = e.clientX, a0 = (from + to) / 2;
    const move = (ev: { clientX: number; clientY: number }) => {
      const r = el.current?.getBoundingClientRect();
      if (!r) return;
      if (by === "scrub") return put(v0 + Math.round((ev.clientX - x0) / 4) * step);
      if (by === "turn") {
        let d = (Math.atan2(ev.clientX - r.left - r.width / 2, -(ev.clientY - r.top - r.height / 2)) - a0) % (Math.PI * 2);
        if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        return put(min + (max - min) * Math.min(1, Math.max(0, (a0 + d - from) / (to - from))));
      }
      put(min + (max - min) * Math.min(1, Math.max(0, by === "up" ? (r.bottom - ev.clientY) / r.height : (ev.clientX - r.left) / r.width)));
    };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
    if (by !== "scrub") move(e);
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const d = { ArrowUp: 1, ArrowRight: 1, PageUp: 10, ArrowDown: -1, ArrowLeft: -1, PageDown: -10 }[e.key];
    if (d) { e.preventDefault(); e.stopPropagation(); put(value + d * step); }
  };
  return { ref: el, onPointerDown, onKeyDown, tabIndex: 0, role: "slider", "aria-label": name, "aria-valuemin": min, "aria-valuemax": max, "aria-valuenow": value, "aria-valuetext": text, "data-dial": "" };
}

/** Undo, Revert and Save, in the words of the room. */
export function Saving({ r, save = "Save", saved = "Saved" }: { r: RoomProps; save?: string; saved?: string }) {
  return (
    <>
      <button type="button" disabled={!r.canUndo} title="Undo the last change (Ctrl+Z)" onClick={r.undo}>Undo</button>
      <button type="button" disabled={!r.dirty} title="Drop all unsaved changes" onClick={r.revert}>Revert</button>
      <button type="button" className="save" disabled={!r.dirty} title="Ctrl+S" onClick={r.save}>{r.dirty ? save : saved}</button>
    </>
  );
}
/** A place of the room, for its navigation. `full`: the complete page with every option. */
export type Place = "menu" | "options" | "looks" | "file" | "full";
export function usePlace(r: RoomProps): [Place, (p: Place) => void] {
  const [full, setFull] = useState(false);
  useEffect(() => { if (r.tab !== "trigger" && r.tab !== "behavior") setFull(false); }, [r.tab]);
  const now: Place = r.tab === "menu" ? "menu" : r.tab === "appearance" ? "looks" : r.tab === "advanced" ? "file" : full ? "full" : "options";
  return [now, (p) => { setFull(p === "full"); r.setTab(p === "menu" ? "menu" : p === "looks" ? "appearance" : p === "file" ? "advanced" : r.tab === "behavior" ? "behavior" : "trigger"); }];
}
/** The pages a room doesn't redesign: looks and customizing, the settings file, and the complete lists of options. */
export function Plain({ r, place }: { r: RoomProps; place: Place }) {
  return <main className="content room-plain">{place === "looks" ? r.page("appearance") : place === "file" ? r.page("advanced") : <><h3>Opening the ring</h3>{r.page("trigger")}<h3>Behaviour</h3>{r.page("behavior")}</>}</main>;
}
/** `n` from 0 to 1 of a range. */
export const part = (v: number, min: number, max: number) => (v - min) / (max - min);

// ---------------- earlier versions ----------------
/** How many items a menu has, folders included. */
export const count = (ns: NodeT[]): number => ns.reduce((s, n) => s + 1 + count(n.children ?? []), 0);
export function when(iso: string): string {
  const d = new Date(iso), min = (Date.now() - d.getTime()) / 60000;
  if (min < 1) return "Just now";
  if (min < 60) return `${plural(Math.floor(min), "minute")} ago`;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), days = Math.round((day(new Date()) - day(d)) / 864e5), time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return days === 0 ? `Today, ${time}` : days === 1 ? `Yesterday, ${time}` : `${d.toLocaleDateString([], { day: "numeric", month: "long" })}, ${time}`;
}
/** The newest versions that were saved, with what was in them. Loading one is an ordinary change, until it is saved. */
export function useSaves(r: RoomProps, take = 12) {
  const [list, setList] = useState<(SavedVersion & { cfg: Config })[] | null>(null), [problem, setProblem] = useState("");
  useEffect(() => { bridge.history(take).then((l) => setList(l.flatMap((v) => { const p = parseConfig(v.raw); return p.ok ? [{ ...v, cfg: p.config }] : []; }))).catch((e) => { setList([]); setProblem(e instanceof Error ? e.message : String(e)); }); }, [r.dirty, take]);
  return { list, problem };
}

// ---------------- for the rooms that move ----------------
export interface Group { n: NodeT | null; list: NodeT[]; depth: number; parent: NodeT | null }
/** Every folder with what is in it; the ring comes first. */
export function groups(menu: NodeT[]): Group[] {
  const go = (l: NodeT[], depth: number, parent: NodeT | null): Group[] => l.flatMap((n) => (n.children ? [{ n, list: n.children, depth, parent }, ...go(n.children, depth + 1, n)] : []));
  return [{ n: null, list: menu, depth: 0, parent: null }, ...go(menu, 1, null)];
}
/** Styles with variables of their own. */
export const vars = (v: Record<string, string | number>) => v as React.CSSProperties;
/** Where the pointer was last seen in the window. */
export const pointer = { x: 300, y: 60 };
addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** Draws something for as long as it is on the screen. With animations off, springs jump and `still` is true. */
export function useFrame(animation: boolean, draw: (now: number, dt: number, still: boolean) => void) {
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    let id = 0, last = performance.now();
    const loop = (now: number) => { id = requestAnimationFrame(loop); motion.still = !animation || calm.matches; latest.current(now, Math.min(0.034, Math.max(0, now - last) / 1000), motion.still); last = now; };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [animation]);
}
/** The buttons of a question with a few answers. */
export function Choice<T extends string | boolean>({ value, options, set, name, attrs }: { value: T; options: readonly (readonly [T, string])[]; set: (v: T) => void; name: string; attrs?: (on: boolean, v: T) => object }) {
  return <span className="ch" role="radiogroup" aria-label={name}>{options.map(([v, l]) => <button type="button" key={String(v)} role="radio" aria-checked={v === value} onClick={() => v !== value && set(v)} {...attrs?.(v === value, v)}>{l}</button>)}</span>;
}
export const HOLD: [boolean, string][] = [[false, "One press"], [true, "Press and hold"]];
export const REST: [boolean, string][] = [[true, "Resting"], [false, "Clicking"]];
export const KEYS: [MouseButton | "", string][] = [["", "Keys only"], ...MICE.slice(1)];
/** What can be done with the selected item. */
export function Acts({ m, earlier = "Earlier", later = "Later", copy = "Copy", remove = "Delete" }: { m: Menu; earlier?: string; later?: string; copy?: string; remove?: string }) {
  return (
    <>
      <button type="button" onClick={() => m.setMore(true)}>All options</button><button type="button" onClick={() => m.move(-1)}>{earlier}</button><button type="button" onClick={() => m.move(1)}>{later}</button>
      <button type="button" onClick={m.copy}>{copy}</button>{m.parent && <button type="button" onClick={m.out}>Move out</button>}<button type="button" onClick={m.remove}>{remove}</button>
    </>
  );
}
/** A way to the complete list, and how much of it the room doesn't show. */
export const Every = ({ o, go, children = "Show every option" }: { o: Options; go: (p: Place) => void; children?: string }) => <p className="every">{o.problem ? `${o.problem} ` : ""}{o.others > 0 ? `${plural(o.others, "more trigger")} set. ` : ""}<button type="button" onClick={() => go("full")}>{children}</button></p>;
