/** The first-time setup without its window: what is suggested, and what happens to the menu while somebody builds it. */
import type { InstalledApp, RdpDir, RdpFile } from "../lib/bridge";
import { addNode, findNode, locate, mapNode, moveTo, removeNode, uniqueId } from "../lib/treeOps";
import type { NodeT, Trigger } from "../lib/types";

export interface Site { label: string; url: string }
/** A ring is easy to hit up to about this many items; what is more goes into folders. */
export const ROOMY = 8;
/** So many apps are ticked for somebody at most. */
const TICKED = 6;

/** "Microsoft Teams" is long for a slice, and everybody says "Teams". */
export const shortName = (name: string) => (name === "Visual Studio Code" ? "VS Code" : name.replace(/^(Microsoft|Google) (?=\S)/, "").replace(/ \((new|classic|desktop)\)$/i, ""));

const USUAL = ["Teams", "Slack", "VS Code", "Word", "Excel", "Spotify", "WhatsApp", "Discord"];
const KNOWN = ["File Explorer", "Edge", "Chrome", "Firefox", "Outlook", "PowerPoint", "OneNote", "Notepad", "Calculator", "Terminal", "Photos", "Snipping Tool", "Paint", "Sticky Notes", "Zoom Workplace", "Notion", "Figma", "Calendar", "Clock", "Camera", "Settings"];
/** The apps in the order to offer them: the user's own browser and mail, then what many people use, then all others. `ticked`: how many of the first are chosen already. */
export function suggest(apps: InstalledApp[], defaults: string[]): { apps: InstalledApp[]; ticked: number } {
  const own = defaults.flatMap((p) => apps.find((a) => a.path === p) ?? []), named = (names: string[]) => names.flatMap((n) => apps.find((a) => shortName(a.name) === n && !own.includes(a)) ?? []);
  const usual = named(USUAL), first = [...own, ...usual, ...named(KNOWN)], all = new Set(first);
  return { apps: [...first, ...apps.filter((a) => !all.has(a))], ticked: Math.min(TICKED, own.length + usual.length) };
}

const WRITTEN: Record<string, string> = { github: "GitHub", gitlab: "GitLab", youtube: "YouTube", linkedin: "LinkedIn", chatgpt: "ChatGPT", whatsapp: "WhatsApp", stackoverflow: "Stack Overflow" };
/** What somebody typed as a website, or null if it can't be one. */
export function siteOf(text: string): Site | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `https://${t}`);
    if (!/^https?:$/.test(u.protocol) || !(u.hostname.includes(".") || u.hostname === "localhost")) return null;
    const host = u.hostname.replace(/^www\./, ""), parts = host.split("."), name = /^[\d.]+$/.test(host) ? host : parts.length > 2 && parts[0].length > 3 ? parts[0] : parts[Math.max(0, parts.length - (/^(co|com|org|net|gov|ac)$/.test(parts.at(-2)!) && parts.length > 2 ? 3 : 2))];
    return { label: WRITTEN[name] ?? (name === host ? host : name[0].toUpperCase() + name.slice(1)), url: u.pathname === "/" && !u.search && !u.hash ? u.origin : u.href };
  } catch { return null; }
}

/** In a path that was picked, a dollar sign is just a dollar sign. */
const plain = (path: string) => path.replace(/\$/g, "$$$$");

const nameOf = (dir: string) => dir.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || dir;

// ---------------- putting things in ----------------
const leaves = (l: NodeT[]): NodeT[] => l.flatMap((n) => (n.children ? leaves(n.children) : [n]));
const same = (n: NodeT, a: NodeT["action"]) => JSON.stringify(n.action) === JSON.stringify(a);
/** The item that does this, wherever it is. */
export const itemFor = (menu: NodeT[], action: NodeT["action"]) => leaves(menu).find((n) => same(n, action)) ?? null;
export const appAction = (a: InstalledApp) => ({ type: "open" as const, path: a.path });

/** Put an item in a folder, or on the ring itself (null). What is there already is moved instead of doubled. */
export function put(menu: NodeT[], to: string | null, n: Omit<NodeT, "id">, before?: string): NodeT[] {
  const old = itemFor(menu, n.action);
  if (old) return moveAll(menu, [old.id], to, before);
  const id = uniqueId(menu, n.label ?? "item"), made = addNode(menu, to, { id, ...n });
  return before ? moveAll(made, [id], to, before) : made;
}
export const putApp = (menu: NodeT[], to: string | null, a: InstalledApp, before?: string) => put(menu, to, { label: shortName(a.name), action: appAction(a) }, before);
export const putSite = (menu: NodeT[], to: string | null, s: Site) => put(menu, to, { label: s.label, icon: "Globe", action: { type: "url", url: s.url } });

/** Each folder that was picked becomes a folder with its name, and the folders in it with remote desktops become folders in that. */
export function putServers(menu: NodeT[], to: string | null, dirs: RdpDir[]): NodeT[] {
  for (const d of dirs) {
    const files = d.files.filter((f) => !itemFor(menu, rdpAction(f)));
    if (!files.length) continue;
    const top = uniqueId(menu, nameOf(d.dir)), inner = new Map<string, string>();
    menu = addNode(menu, to, { id: top, label: nameOf(d.dir), icon: "Server", children: [] });
    for (const f of files) {
      if (f.group && !inner.has(f.group)) { const id = uniqueId(menu, f.group); menu = addNode(menu, top, { id, label: f.group, icon: "Folder", children: [] }); inner.set(f.group, id); }
      menu = addNode(menu, f.group ? inner.get(f.group)! : top, { id: uniqueId(menu, f.name), label: f.name, icon: "Monitor", action: rdpAction(f) });
    }
  }
  return menu;
}
const rdpAction = (f: RdpFile) => ({ type: "rdp" as const, file: plain(f.path) });

/** Take out everything that does one of these. A folder that loses its last item that way goes too; an empty one that waits to be filled stays. */
export function takeOut(menu: NodeT[], actions: NodeT["action"][]): NodeT[] {
  return menu.flatMap((n) => {
    if (!n.children) return actions.some((a) => same(n, a)) ? [] : [n];
    const children = takeOut(n.children, actions);
    return children.length || !n.children.length ? [{ ...n, children }] : [];
  });
}
export const holdsAny = (menu: NodeT[], d: RdpDir) => d.files.some((f) => itemFor(menu, rdpAction(f)));
/** The same for a folder of remote desktops. */
export const takeOutServers = (menu: NodeT[], d: RdpDir) => takeOut(menu, d.files.map(rdpAction));

// ---------------- arranging ----------------
/** Move items to a folder, or to the ring itself (null); in front of `before` if that is given. Folders never end up in themselves. */
export function moveAll(menu: NodeT[], ids: string[], to: string | null, before?: string): NodeT[] {
  const inside = (id: string) => ids.some((o) => { const f = o !== id && findNode(menu, o); return !!f && !!f.children && !!findNode(f.children, id); });
  return ids.filter((id) => !inside(id)).reduce((m, id) => {
    const n = findNode(m, id);
    if (!n || id === before) return m;
    if (before) return moveTo(m, id, before, "before");
    return to === null ? addNode(removeNode(m, id), null, n) : moveTo(m, id, to, "into");
  }, menu);
}

/** Take a folder away and leave what was in it in its place. */
export function unpack(menu: NodeT[], id: string): NodeT[] {
  const f = findNode(menu, id), at = locate(menu, id);
  if (!f?.children || !at) return menu;
  const open = (l: NodeT[]) => [...l.slice(0, at.index), ...f.children!, ...l.slice(at.index + 1)];
  return at.parent === null ? open(menu) : mapNode(menu, at.parent, (p) => ({ ...p, children: open(p.children!) }));
}

/** All folders with the names of those around them, from the outside in. */
export const foldersOf = (l: NodeT[], up: string[] = []): { node: NodeT; up: string[] }[] => l.flatMap((n) => (n.children ? [{ node: n, up }, ...foldersOf(n.children, [...up, n.label ?? n.id])] : []));

/** With the icons of the apps, by their path. */
export const withPictures = (l: NodeT[], pictures: Record<string, string>): NodeT[] => l.map((n) => {
  if (n.children) return { ...n, children: withPictures(n.children, pictures) };
  const image = n.action?.type === "open" ? pictures[n.action.path] : undefined;
  return image ? { ...n, image, display: "image+text" as const } : n;
});
/** A folder without anything in it is of no use on the ring. */
export const withoutEmpty = (l: NodeT[]): NodeT[] => l.flatMap((n) => {
  if (!n.children) return [n];
  const children = withoutEmpty(n.children);
  return children.length ? [{ ...n, children }] : [];
});

/** The ways to open the ring. Any number of them work side by side. */
export interface Ways { keyboard: boolean; shortcut: string; wheel: boolean; side: boolean; sideButton: "back" | "forward" }
export const triggersFor = (w: Ways): Trigger[] => [
  ...(w.keyboard ? [{ type: "keyboard" as const, shortcut: w.shortcut, mode: "press" as const }] : []),
  ...(w.wheel ? [{ type: "mouse" as const, button: "middle" as const, mode: "press" as const }] : []),
  ...(w.side ? [{ type: "mouse" as const, button: w.sideButton, mode: "press" as const }] : []),
];
