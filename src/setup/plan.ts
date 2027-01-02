/** The first-time setup without its window: what is suggested, and the menu that comes out of it. */
import type { InstalledApp, RdpFile } from "../lib/bridge";
import type { NodeT, Trigger } from "../lib/types";

export interface Site { label: string; url: string }
export interface Place { id: string; label: string; icon: string; path: string }
export interface Choices { apps: (InstalledApp & { image?: string })[]; places: Place[]; sites: Site[]; servers: RdpFile[] }

/** A ring is easy to hit up to about this many items; what is more goes into folders. */
export const ROOMY = 8;
/** So many apps are ticked for somebody at most. */
const TICKED = 6;

/** Windows' own names for them: these stay right when somebody keeps the folder somewhere else, such as in OneDrive. */
export const PLACES: Place[] = [
  { id: "documents", label: "Documents", icon: "FileText", path: "shell:Personal" }, { id: "downloads", label: "Downloads", icon: "Download", path: "shell:Downloads" },
  { id: "desktop", label: "Desktop", icon: "Monitor", path: "shell:Desktop" }, { id: "pictures", label: "Pictures", icon: "Image", path: "shell:My Pictures" },
];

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

/** One folder for the servers, with the folders they were in, if there was more than one. */
function serverFolder(files: RdpFile[], node: (label: string, rest: Partial<NodeT>) => NodeT): NodeT {
  const one = (f: RdpFile) => node(f.name, { icon: "Monitor", action: { type: "rdp", file: plain(f.path) } });
  const top = node("Servers", { icon: "Server", children: [] }), groups = [...new Set(files.map((f) => f.group))];
  top.children = groups.length < 2 ? files.map(one) : groups.flatMap((g) => { const of = files.filter((f) => f.group === g); if (!g) return of.map(one); const folder = node(g, { icon: "Folder", children: [] }); folder.children = of.map(one); return [folder]; });
  return top;
}

export function buildMenu(c: Choices): NodeT[] {
  const ids = new Set<string>();
  const node = (label: string, rest: Partial<NodeT>): NodeT => {
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
    let id = slug;
    for (let i = 2; ids.has(id); i++) id = `${slug}-${i}`;
    ids.add(id);
    return { id, label, ...rest };
  };
  const folder = (label: string, icon: string, make: () => NodeT[]) => { const f = node(label, { icon, children: [] }); f.children = make(); return f; };
  const place = (p: Place) => node(p.label, { icon: p.icon, action: { type: "open", path: p.path } }), site = (s: Site) => node(s.label, { icon: "Globe", action: { type: "url", url: s.url } });
  const app = (a: Choices["apps"][number]) => node(shortName(a.name), { ...(a.image ? { image: a.image, display: "image+text" as const } : {}), action: { type: "open", path: a.path } });

  // how much the rest takes decides how many apps fit next to it
  const rest = (c.places.length > 1 ? 1 : c.places.length) + (c.sites.length > 2 ? 1 : c.sites.length) + (c.servers.length ? 1 : 0), room = ROOMY - rest;
  const direct = c.apps.length <= room ? c.apps : c.apps.slice(0, room - 1), more = c.apps.slice(direct.length);
  return [
    ...direct.map(app),
    ...(more.length ? [folder("More apps", "LayoutGrid", () => more.map(app))] : []),
    ...(c.places.length > 1 ? [folder("Folders", "Folder", () => c.places.map(place))] : c.places.map(place)),
    ...(c.sites.length > 2 ? [folder("Websites", "Globe", () => c.sites.map(site))] : c.sites.map(site)),
    ...(c.servers.length > 1 ? [serverFolder(c.servers, node)] : c.servers.map((f) => node(f.name, { icon: "Monitor", action: { type: "rdp", file: plain(f.path) } }))),
  ];
}

/** The ways to open the ring. Any number of them work side by side. */
export interface Ways { keyboard: boolean; shortcut: string; wheel: boolean; side: boolean; sideButton: "back" | "forward" }
export const triggersFor = (w: Ways): Trigger[] => [
  ...(w.keyboard ? [{ type: "keyboard" as const, shortcut: w.shortcut, mode: "press" as const }] : []),
  ...(w.wheel ? [{ type: "mouse" as const, button: "middle" as const, mode: "press" as const }] : []),
  ...(w.side ? [{ type: "mouse" as const, button: w.sideButton, mode: "press" as const }] : []),
];
