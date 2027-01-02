/** Folders that belong to a program: the ring opens in them while that program is in front. */
import type { NodeT } from "./types";

/** "C:\…\EXCEL.EXE", "Excel.exe" and "excel" are the same program. */
export const plainName = (file: string) => file.trim().split(/[\\/]/).pop()!.toLowerCase().replace(/\.exe$/, "");
const belongs = (n: NodeT, app: string | null | undefined) => !!app && !!n.children && !!n.programs?.some((p) => plainName(p) === plainName(app));

/** The way to the first folder that belongs to the program and has something in it; empty for the normal ring. */
export function wayFor(menu: NodeT[], app: string | null | undefined): NodeT[] {
  for (const n of menu) {
    if (!n.children?.length) continue;
    if (belongs(n, app)) return [n];
    const way = wayFor(n.children, app);
    if (way.length) return [n, ...way];
  }
  return [];
}

/** The menu without the folders that only belong to other programs. A ring that would be empty shows them all the same. */
export function menuFor(menu: NodeT[], app: string | null | undefined): NodeT[] {
  const left = menu.filter((n) => !(n.onlyThere && n.children && n.programs?.length) || belongs(n, app));
  return (left.length ? left : menu).map((n) => (n.children?.some((c) => c.children) ? { ...n, children: menuFor(n.children, app) } : n));
}
