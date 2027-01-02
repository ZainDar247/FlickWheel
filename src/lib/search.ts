import type { NodeT } from "./types";

/** Small letters without accents, so that "uber" finds "Über". */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export interface Found { node: NodeT; /** Names of the folders it is in. */ where: string[] }

/** Items and folders anywhere in the menu with this in their name. Best first: names that start with it, then words that do, then the rest; menu order otherwise. */
export function searchMenu(menu: NodeT[], query: string, most = Infinity): Found[] {
  const q = plain(query.trim());
  if (!q) return [];
  const out: (Found & { k: number })[] = [];
  const walk = (level: NodeT[], where: string[]) => {
    for (const node of level) {
      const name = node.label?.trim() || node.id, n = plain(name);
      const k = n.startsWith(q) ? 0 : n.split(/[\s\-_./()]+/).some((w) => w.startsWith(q)) || n.includes(" " + q) ? 1 : n.includes(q) ? 2 : 3;
      if (k < 3) out.push({ node, where, k });
      if (node.children) walk(node.children, [...where, name]);
    }
  };
  walk(menu, []);
  return out.sort((a, b) => a.k - b.k).slice(0, most).map(({ node, where }) => ({ node, where }));
}

/** What an item opens, for two of the same name in the same folder. */
function target(n: NodeT): string {
  const a = n.action, up = (p: string) => p.split(/[\\/]/).slice(-2, -1)[0] || p;
  switch (a?.type) {
    case "rdp": return up(a.file);
    case "open": return /^shell:/i.test(a.path) ? "App" : up(a.path);
    case "url": return a.url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
    case "run": return [a.command, ...(a.args ?? [])].join(" ");
    default: return n.children ? "Folder" : "";
  }
}
/** What to write next to each result: its folder, as soon as they come from different ones; for those with the same name a few words that only fit this one. Null if there is nothing to tell. */
export function tellApart(found: Found[]): (string | null)[] {
  const name = (f: Found) => plain(f.node.label?.trim() || f.node.id);
  const mixed = new Set(found.map((f) => f.where.join("\n"))).size > 1;
  return found.map((f) => {
    const twins = found.filter((x) => x !== f && name(x) === name(f));
    if (!twins.length) return mixed ? f.where.at(-1) ?? null : null;
    const at = (x: Found, k: number) => x.where.slice(-k).join(" › ") || "On the ring";
    for (let k = 1; k <= Math.max(1, ...[f, ...twins].map((x) => x.where.length)); k++) if (twins.every((x) => at(x, k) !== at(f, k))) return at(f, k);
    const what = target(f.node);
    return what && twins.some((x) => target(x.node) !== what) ? what : at(f, 1);
  });
}
