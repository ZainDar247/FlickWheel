import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Copy, CornerLeftUp, CornerRightDown, FolderPlus, Plus, Trash2 } from "lucide-react";
import { clamp, fitCount } from "../lib/geometry";
import { buildItems } from "../lib/menuState";
import { addNode, canMoveTo, duplicateNode, findNode, indentNode, locate, mapNode, moveNode, moveTo, outdentNode, removeNode, uniqueId, type DropPos } from "../lib/treeOps";
import type { Config, NodeT, Theme } from "../lib/types";
import { pathTo } from "../lib/treeOps";
import { EditPreview } from "../looks/LookRing";
import { Ring } from "../ui/Ring";
import { Browser, type Dnd } from "./Browsers";
import { defaultAction, NodeForm, okToEmpty } from "./NodeForm";

interface Props {
  cfg: Config;
  theme: Theme;
  setMenu: (m: NodeT[]) => void;
  /** Shown below the menu by the look that has all its controls on one panel. */
  extra?: React.ReactNode;
}

export function MenuEditor({ cfg, theme, setMenu, extra }: Props) {
  const [sel, setSel] = useState<string | null>(cfg.menu[0]?.id ?? null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const menu = cfg.menu;
  const node = sel ? findNode(menu, sel) : null;
  const loc = sel ? locate(menu, sel) : null;

  // ---- drag & drop: press and hold a row (or just drag it), then move. Top of a row = before, bottom = after,
  // middle of a folder = into it. Pointer events instead of HTML5 drag, so it behaves the same everywhere. ----
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; pos: DropPos } | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; label: string } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const press = (e: React.PointerEvent, n: NodeT) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest(".twisty")) return;
    const sx = e.clientX, sy = e.clientY, label = n.label ?? n.id, tree = menu;
    let started = false, target: { id: string; pos: DropPos } | null = null, hold: number | undefined;

    const begin = () => {
      if (started) return;
      started = true;
      window.clearTimeout(hold);
      setDragId(n.id);
      document.body.classList.add("dragging-row");
      setGhost({ x: sx, y: sy, label });
    };
    const stop = () => {
      window.clearTimeout(hold);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      document.body.classList.remove("dragging-row");
      setDragId(null); setDrop(null); setGhost(null);
    };
    const move = (ev: PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        begin();
      }
      setGhost({ x: ev.clientX, y: ev.clientY, label });
      const list = listRef.current;
      if (list) { // scroll the tree when dragging near its top or bottom edge
        const r = list.getBoundingClientRect();
        if (ev.clientY < r.top + 28) list.scrollTop -= 12;
        else if (ev.clientY > r.bottom - 28) list.scrollTop += 12;
      }
      const row = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-row-id]");
      const id = row?.dataset.rowId;
      const tn = id ? findNode(tree, id) : null;
      if (!row || !id || !tn) { target = null; setDrop(null); return; }
      const rr = row.getBoundingClientRect();
      const y = row.dataset.axis === "x" ? (ev.clientX - rr.left) / rr.width : (ev.clientY - rr.top) / rr.height;
      const pos: DropPos = Array.isArray(tn.children) ? (y < 0.28 ? "before" : y > 0.72 ? "after" : "into") : y < 0.5 ? "before" : "after";
      target = canMoveTo(tree, n.id, id, pos) ? { id, pos } : null;
      setDrop((d) => (d?.id === target?.id && d?.pos === target?.pos ? d : target));
    };
    const up = () => {
      const t = target, wasDrag = started;
      stop();
      if (wasDrag && t) {
        setMenu(moveTo(tree, n.id, t.id, t.pos));
        if (t.pos === "into") setCollapsed((c) => { const x = new Set(c); x.delete(t.id); return x; });
        setSel(n.id);
      }
    };
    const cancel = () => stop();
    const key = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopPropagation(); stop(); } };

    hold = window.setTimeout(begin, 220); // press and hold = start dragging, no movement needed
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  };
  const dnd: Dnd = { dragId, drop, press };

  const toggle = (id: string) => setCollapsed((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const add = (folder: boolean) => {
    const base = folder ? "New folder" : "New item";
    const n: NodeT = {
      id: uniqueId(menu, base), label: base,
      ...(folder ? { children: [] } : { action: defaultAction("open") }),
    };
    // into the selected folder, else next to the selected item, else at the root
    const parent = node && Array.isArray(node.children) ? node.id : loc?.parent ?? null;
    setMenu(addNode(menu, parent, n));
    if (parent) setCollapsed((s) => { const c = new Set(s); c.delete(parent); return c; });
    setSel(n.id);
  };
  const remove = () => {
    if (!sel || (node && !okToEmpty(node, "Deleting it"))) return;
    const next = removeNode(menu, sel);
    setMenu(next);
    setSel(next[0]?.id ?? null);
  };
  const dup = () => {
    if (!sel) return;
    const r = duplicateNode(menu, sel);
    setMenu(r.menu);
    setSel(r.newId);
  };

  // preview: a folder shows its own contents, anything else shows the level it lives in
  const preview = useMemo(() => {
    const isFolder = node && Array.isArray(node.children);
    let level: NodeT[] = menu;
    if (isFolder) level = node!.children!;
    else if (loc?.parent) level = findNode(menu, loc.parent)?.children ?? menu;
    const inner = Math.min(theme.innerRadius, 120);
    const outer = inner + clamp(theme.thickness, 60, 220);
    const { items } = buildItems(level, !!isFolder || !!loc?.parent, 0, fitCount(inner, outer));
    const hl = !isFolder && sel ? items.findIndex((i) => i.kind === "node" && i.node.id === sel) : -1;
    return { items, inner, outer, hl: hl >= 0 ? hl : null };
  }, [menu, node, loc?.parent, sel, theme.innerRadius, theme.thickness]);

  const pad = preview.outer + 10, skin = theme.settingsLook, sideways = skin === "detent" || skin === "headline" || skin === "fan";
  const tb = (title: string, onClick: () => void, icon: React.ReactNode, disabled = false) => (
    <button type="button" className="icon-btn" title={title} aria-label={title} onClick={onClick} disabled={disabled}>{icon}</button>
  );

  const toolbar = (
    <div className="toolbar">
      <button type="button" className="btn primary" onClick={() => add(false)}><Plus size={14} /> Item</button>
      <button type="button" className="btn" onClick={() => add(true)}><FolderPlus size={14} /> Folder</button>
      <span className="spacer" />
      {tb("Move earlier", () => sel && setMenu(moveNode(menu, sel, -1)), sideways ? <ArrowLeft size={16} /> : <ArrowUp size={16} />, !sel)}
      {tb("Move later", () => sel && setMenu(moveNode(menu, sel, 1)), sideways ? <ArrowRight size={16} /> : <ArrowDown size={16} />, !sel)}
      {tb("Move out of folder", () => sel && setMenu(outdentNode(menu, sel)), <CornerLeftUp size={16} />, !loc?.parent)}
      {tb("Move into the folder before it", () => sel && setMenu(indentNode(menu, sel)), <CornerRightDown size={16} />, !sel)}
      {tb("Duplicate", dup, <Copy size={16} />, !sel)}
      {tb("Delete", remove, <Trash2 size={16} />, !sel)}
    </div>
  );
  const browser = (
    <section className="pane tree">
      {toolbar}
      <div className="tree-list" ref={listRef}>
        <Browser skin={skin} menu={menu} sel={sel} onSel={setSel} dnd={dnd} collapsed={collapsed} onToggle={toggle} dark={theme.settingsMode === "dark"} />
        {menu.length > 0 && !sideways && <p className="muted small pad">Tip: press and hold an item, then drag it. Drop it on the middle of a folder to move it inside.</p>}
      </div>
    </section>
  );
  const details = (
    <section className="pane details">
      {node ? <NodeForm key={node.id} node={node} onChange={(n) => setMenu(mapNode(menu, node.id, () => n))} />
            : <p className="muted pad">Select an item to edit it.</p>}
    </section>
  );
  const ring = (
    <section className="pane preview">
      {theme.look !== "classic" ? <EditPreview look={theme.look} cfg={cfg} path={sel ? pathTo(menu, sel) : []} id={sel} onPick={setSel} />
      : <svg viewBox={`${-pad} ${-pad} ${pad * 2} ${pad * 2}`} className="preview-svg">
          <Ring items={preview.items} highlight={preview.hl} innerR={preview.inner} outerR={preview.outer} theme={theme}
            title={node?.label ?? ""} subtitle={undefined}
            onPick={(i) => { const it = preview.items[i]; if (it?.kind === "node") setSel(it.node.id); }} />
        </svg>}
      <p className="muted small">Click an item to edit it.</p>
    </section>
  );

  return (
    <div className="menu-editor" data-skin={skin}>
      {browser}{ring}{details}{extra}
      {ghost && <div className="drag-ghost" style={{ left: ghost.x + 12, top: ghost.y + 8 }}>{ghost.label}</div>}
    </div>
  );
}
