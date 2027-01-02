import type { InstalledApp } from "./bridge";
import type { NodeT } from "./types";

/** Names that start with it come first, then words that do, then the rest. */
export function findApps(apps: InstalledApp[], q: string): InstalledApp[] {
  const s = q.trim().toLowerCase();
  if (!s) return apps;
  const score = (n: string) => (n.startsWith(s) ? 0 : n.split(/[\s\-_.()]+/).some((w) => w.startsWith(s)) ? 1 : n.includes(s) ? 2 : 3);
  return apps.map((a) => ({ a, k: score(a.name.toLowerCase()) })).filter((x) => x.k < 3).sort((x, y) => x.k - y.k).map((x) => x.a);
}

/** What the item becomes when an app is chosen for it: its name only if the user hasn't given one. */
export function withApp(n: NodeT, app: InstalledApp, image: string | null): Partial<NodeT> {
  const unnamed = !n.label?.trim() || /^New item( \d+)?$/.test(n.label);
  return { action: { type: "open", path: app.path }, ...(unnamed ? { label: app.name } : {}), ...(image ? { image, display: n.display === "icon" || n.display === "image" ? "image" : "image+text" } : {}) };
}
