import type { NodeT } from "./types";

export function isFolder(n: NodeT): boolean {
  return Array.isArray(n.children);
}
