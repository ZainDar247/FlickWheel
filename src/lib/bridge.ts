import exampleConfig from "../../config.example.json?raw";

export interface ConfigPayload {
  raw: string;
  error: string | null;
  configDir: string;
  firstRun: boolean;
  /** Nobody ever had a menu here: show the first-time setup. */
  needsSetup?: boolean;
}

export interface OpenPayload {
  /** Cursor position inside the overlay, CSS px. */
  x: number;
  y: number;
  /** Overlay size, CSS px. */
  w: number;
  h: number;
  /** The file name of the program that was in front. */
  app?: string | null;
  /** The trigger is still pressed: letting go on an item chooses it. */
  held?: boolean;
}

export interface UpdateState {
  current: string;
  /** false for a copy built from source, which can't update itself. */
  installed: boolean;
  available: string | null;
  installing: boolean;
  percent: number;
  error: string | null;
}

export type BridgeEvent = "menu:open" | "menu:close" | "menu:letgo" | "config:changed" | "servers:light" | "practice:changed" | "practice:chosen" | "update:changed" | "guide:open";

/** A folder that was picked, with the remote desktop files in it. */
export interface RdpDir { dir: string; files: RdpFile[] }

/** Grey: still checking. Green: answers. Yellow: answers, but something got lost on the way. Red: no answer. */
export type Light = "grey" | "green" | "yellow" | "red";

/** A program with a window open; `file` is the name of its file, such as "EXCEL.EXE". */
export interface OpenProgram { name: string; file: string }

/** An app from the Start menu; `path` is Windows' own name for it, which stays the same when it is updated. */
export interface InstalledApp { name: string; path: string }

/** A remote desktop file, and the folder it was in below the one that was searched. */
export interface RdpFile { name: string; path: string; group: string | null }

/** An earlier saved version of the configuration. */
export interface SavedVersion { name: string; saved: string; raw: string }

export interface Bridge {
  /** false when running in a plain browser (npm run dev) with a mock backend. */
  native: boolean;
  /** Can it move the real pointer? */
  canWarp: boolean;
  /** `ring`: for the ring itself, which shows the menu of the setup while somebody practises. */
  getConfig(ring?: boolean): Promise<ConfigPayload>;
  saveConfig(json: string): Promise<void>;
  /** The newest saved versions, newest first; the first one is usually what is saved now. */
  history(take: number): Promise<SavedVersion[]>;
  /** `linger`: how long the window stays after a start that worked, to confirm the choice (ms). */
  runNode(id: string, linger?: number): Promise<void>;
  closeOverlay(): Promise<void>;
  /** The overlay drew its first frame — the shell may now reveal the window. */
  overlayReady(): Promise<void>;
  /** The overlay page is there and hears the events. */
  overlayListening(): Promise<void>;
  warpCursor(x: number, y: number): Promise<void>;
  loadImage(path: string): Promise<string>;
  /** Copy a local image into the config folder; resolves to the config-relative path ("images/x.png"). */
  importImage(path: string): Promise<string>;
  openSettings(): Promise<void>;
  openConfigDir(): Promise<void>;
  /** Is the app registered to start when the user signs in to Windows? */
  getAutostart(): Promise<boolean>;
  setAutostart(enabled: boolean): Promise<boolean>;
  /** A guide that `howto --open` on the command line asked for, once. */
  takeGuide(): Promise<string | null>;
  getUpdate(): Promise<UpdateState>;
  checkUpdate(): Promise<UpdateState>;
  /** Install the version found by the last check; the app then restarts by itself. */
  installUpdate(): Promise<void>;
  pickFile(opts?: { title?: string; extensions?: string[] }): Promise<string | null>;
  /** The lights of the remote desktops, by menu item; changes follow as "servers:light". Only the servers of the items in `seen` are looked at. */
  servers(seen?: string[]): Promise<Record<string, Light>>;
  openPrograms(): Promise<OpenProgram[]>;
  installedApps(): Promise<InstalledApp[]>;
  /** Paths of the apps that open web pages and mail here. */
  defaultApps(): Promise<string[]>;
  /** The ring opens with this configuration, without saving it; choosing something only reports "practice:chosen". */
  practice(json: string): Promise<void>;
  endPractice(): Promise<void>;
  skipSetup(): Promise<void>;
  /** Let the user pick folders, several at once if they like, and find the remote desktop files in each; empty if they changed their mind. */
  pickRdpFolders(): Promise<RdpDir[]>;
  /** The app's icon as a data: URL, or null if it has none. */
  appIcon(path: string): Promise<string | null>;
  /** Copy the app's icon into the config folder; resolves to the path for an item's `image`. */
  keepAppIcon(app: InstalledApp): Promise<string | null>;
  /** Add the auth token to a same-origin URL (for <img src>). */
  assetUrl(path: string): string;
  on<T = unknown>(event: BridgeEvent, cb: (p: T) => void): Promise<() => void>;
}

// The ASP.NET Core MVC page that hosts this bundle injects a per-launch secret.
const token: string | undefined = (window as unknown as { __APP_TOKEN?: string }).__APP_TOKEN || undefined;
const isNative = token !== undefined;

// ---------------- real backend: ASP.NET Core MVC over loopback HTTP ----------------
async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: { "X-App-Token": token!, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(j?.error ?? `${res.status} ${res.statusText}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

let source: EventSource | undefined;
const events = () => (source ??= new EventSource(`/events?t=${encodeURIComponent(token!)}`));

const native: Bridge = {
  native: true,
  canWarp: true,
  getConfig: (ring) => api("GET", `/api/config${ring ? "?ring=true" : ""}`),
  saveConfig: (json) => api("PUT", "/api/config", { json }),
  history: (take) => api("GET", `/api/config/history?take=${take}`),
  runNode: (id, linger = 0) => api("POST", `/api/run/${encodeURIComponent(id)}?linger=${Math.round(linger)}`),
  closeOverlay: () => api("POST", "/api/overlay/close"),
  overlayReady: () => api("POST", "/api/overlay/ready"),
  async overlayListening() {
    const es = events();
    if (es.readyState !== EventSource.OPEN) await new Promise((ok) => es.addEventListener("open", ok, { once: true }));
    await api("POST", "/api/overlay/listening");
  },
  warpCursor: (x, y) => api("POST", "/api/cursor", { x, y }),
  loadImage: async (path) => (await api<{ dataUrl: string }>("GET", `/api/image?path=${encodeURIComponent(path)}`)).dataUrl,
  importImage: async (path) => (await api<{ path: string }>("POST", "/api/image/import", { path })).path,
  openSettings: () => api("POST", "/api/settings/open"),
  openConfigDir: () => api("POST", "/api/config-dir/open"),
  getAutostart: async () => (await api<{ enabled: boolean }>("GET", "/api/startup")).enabled,
  setAutostart: async (enabled) => (await api<{ enabled: boolean }>("PUT", "/api/startup", { enabled })).enabled,
  takeGuide: async () => (await api<{ id: string | null }>("POST", "/api/guide/take")).id,
  getUpdate: () => api("GET", "/api/update"),
  checkUpdate: () => api("POST", "/api/update/check"),
  installUpdate: () => api("POST", "/api/update/install"),
  pickFile: async (opts) => (await api<{ path: string | null }>("POST", "/api/pick-file", { title: opts?.title, extensions: opts?.extensions })).path,
  servers: (seen = []) => api("GET", `/api/servers?${seen.map((id) => `seen=${encodeURIComponent(id)}`).join("&")}`),
  openPrograms: () => api("GET", "/api/programs"),
  installedApps: () => api("GET", "/api/apps"),
  defaultApps: () => api("GET", "/api/apps/defaults"),
  practice: (json) => api("PUT", "/api/setup/practice", { json }),
  endPractice: () => api("DELETE", "/api/setup/practice"),
  skipSetup: () => api("POST", "/api/setup/skip"),
  pickRdpFolders: () => api("POST", "/api/setup/rdp"),
  appIcon: async (path) => (await api<{ dataUrl: string | null }>("GET", `/api/apps/icon?path=${encodeURIComponent(path)}`)).dataUrl,
  keepAppIcon: async (app) => (await api<{ path: string | null }>("POST", "/api/apps/icon/import", app)).path,
  assetUrl: (p) => `${p}${p.includes("?") ? "&" : "?"}t=${encodeURIComponent(token!)}`,
  async on(event, cb) {
    const es = events();
    const h = (e: Event) => cb(JSON.parse((e as MessageEvent<string>).data));
    es.addEventListener(event, h);
    return () => es.removeEventListener(event, h);
  },
};

// ---------------- browser mock: lets the UI run (and be tested) with no backend ----------------
const KEY = "launcher.mock.config";
const bus = new EventTarget();
const emit = (name: string, detail?: unknown) => bus.dispatchEvent(new CustomEvent(name, { detail }));

export const mockLog: string[] = [];
(globalThis as { __mockLog?: string[] }).__mockLog = mockLog;
// browser-mock only: lets tests push events (e.g. "config:changed") into the UI
(globalThis as { __mockEmit?: typeof emit }).__mockEmit = emit;

const mockApps: Record<string, string> = { Calculator: "#4b5563", Calendar: "#2563eb", Camera: "#7c3aed", "Code Editor": "#0284c7", Mail: "#0369a1", Maps: "#15803d", Music: "#be185d", Notepad: "#0891b2", Paint: "#c2410c", Photos: "#4338ca", "Snipping Tool": "#9f1239", Terminal: "#1f2937" };
const mockIcon = (name: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="4" y="4" width="40" height="40" rx="10" fill="${mockApps[name] ?? "#555"}"/><text x="24" y="33" font-family="Segoe UI" font-size="25" font-weight="600" text-anchor="middle" fill="#fff">${name[0]}</text></svg>`)}`;
/** ?setup shows what a new user sees. */
let mockSetup = new URLSearchParams(globalThis.location?.search ?? "").has("setup");
let mockPicks = 0;
const mockSaves: SavedVersion[] = [];
const mockUpdate: UpdateState = { current: "0.0.0", installed: true, available: null, installing: false, percent: 0, error: null };

const mock: Bridge = {
  native: false,
  canWarp: "__mockWarp" in globalThis, // the video recorder moves its own pointer
  async getConfig() {
    let raw = exampleConfig;
    try { raw = localStorage.getItem(KEY) ?? exampleConfig; } catch { /* storage blocked */ }
    return { raw, error: null, configDir: "(browser mock)", firstRun: mockSetup, needsSetup: mockSetup };
  },
  async history(take) { const now = (await mock.getConfig()).raw; return [...mockSaves, { name: "start", saved: new Date(Date.now() - 2 * 864e5).toISOString(), raw: mockSaves.length ? mockSaves[0].raw : now }].slice(0, take); },
  async saveConfig(json) {
    mockSetup = false;
    mockSaves.unshift({ name: `save-${mockSaves.length + 1}`, saved: new Date().toISOString(), raw: json });
    try { localStorage.setItem(KEY, json); } catch { /* ignore */ }
    emit("config:changed");
  },
  async runNode(id, linger = 0) {
    mockLog.push(`run:${id}`);
    const fail = (globalThis as { __mockFail?: string }).__mockFail; // tests: make the next starts fail
    if (fail) throw new Error(fail);
    await new Promise((r) => setTimeout(r, linger));
    emit("menu:close");
  },
  async closeOverlay() { mockLog.push("close"); emit("menu:close"); },
  async overlayReady() { mockLog.push("ready"); },
  async overlayListening() {},
  async warpCursor(x, y) { mockLog.push(`warp:${Math.round(x)},${Math.round(y)}`); (globalThis as { __mockWarp?: (s: string) => void }).__mockWarp?.(`${x},${y}`); },
  async loadImage(path) { return (globalThis as { __mockImages?: Record<string, string> }).__mockImages?.[path] ?? path; },
  async importImage(path) { return path; },
  async openSettings() { mockLog.push("settings"); },
  async openConfigDir() { mockLog.push("open-config-dir"); },
  async getAutostart() { try { return localStorage.getItem("launcher.mock.autostart") === "1"; } catch { return false; } },
  async setAutostart(enabled) { try { localStorage.setItem("launcher.mock.autostart", enabled ? "1" : "0"); } catch { /* ignore */ } mockLog.push(`autostart:${enabled}`); return enabled; },
  async takeGuide() { return new URLSearchParams(location.search).get("guide"); },
  async getUpdate() { return mockUpdate; },
  async checkUpdate() { return mockUpdate; },
  async installUpdate() { mockLog.push("update"); },
  async pickFile() { return (globalThis as { __mockPick?: string }).__mockPick ?? null; }, // what the file window would return, for recordings
  async servers(seen = []) { if (seen.length) mockLog.push(`look:${seen.join(",")}`); return (globalThis as { __mockLights?: Record<string, Light> }).__mockLights ?? {}; },
  async defaultApps() { return ["shell:AppsFolder\\Mail"]; },
  async practice(json) { mockLog.push(`practice:${JSON.parse(json).menu.length}`); },
  async endPractice() { mockLog.push("end-practice"); },
  async skipSetup() { mockSetup = false; },
  async pickRdpFolders() { // a different one each time, as if the user went to another place
    const at = ["C:\\Remote desktops", "D:\\Customers"][mockPicks++ % 2], all = mockPicks % 2 ? [["Dev 1", "Office"], ["Dev 2", "Office"], ["Web server", "Hosting"]] : [["Acme", null], ["Globex", null]];
    return [{ dir: at, files: all.map(([name, group]) => ({ name: name!, group, path: `${at}\\${group ? group + "\\" : ""}${name}.rdp` })) }];
  },
  async openPrograms() { return [{ name: "File Explorer", file: "explorer.exe" }, { name: "Google Chrome", file: "chrome.exe" }, { name: "Microsoft Excel", file: "EXCEL.EXE" }]; },
  async installedApps() { return Object.keys(mockApps).map((name) => ({ name, path: `shell:AppsFolder\\${name}` })); },
  async appIcon(path) { return mockIcon(path.split("\\").pop()!); },
  async keepAppIcon(app) { return mockIcon(app.name); },
  assetUrl: (p) => p,
  async on(event, cb) {
    const h = (e: Event) => cb((e as CustomEvent).detail);
    bus.addEventListener(event, h);
    return () => bus.removeEventListener(event, h);
  },
};

export const bridge: Bridge = isNative ? native : mock;
export const emitMock = emit;
