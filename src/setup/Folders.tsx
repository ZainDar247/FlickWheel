/** The ring being built: a box for the ring itself and one for every folder. New things go into the marked one. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Folder, FolderPlus, PackageOpen, Redo2, Trash2, Undo2, X } from "lucide-react";
import { addNode, findNode, mapNode, removeNode, uniqueId } from "../lib/treeOps";
import type { NodeT } from "../lib/types";
import { Sym } from "../settings/rooms/kit";
import { foldersOf, moveAll, unpack } from "./plan";

export const name = (n: NodeT) => n.label ?? n.id;
/** Where something was let go: in a folder or on the ring (null), perhaps in front of another item. */
export interface Target { to: string | null; before?: string }

/** Carry something with the mouse to one of the boxes. `ghost` has to be on the page. */
export function useCarry(menu: NodeT[]): { carry: (e: React.PointerEvent, text: string, drop: (t: Target) => void) => void; ghost: ReactNode } {
  const [ghost, setGhost] = useState<{ text: string; x: number; y: number } | null>(null), now = useRef(menu), stop = useRef<(() => void) | undefined>(undefined);
  now.current = menu;
  useEffect(() => () => stop.current?.(), []);
  const carry = (e: React.PointerEvent, text: string, drop: (t: Target) => void) => {
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let on = false, lit: Element | null = null, target: Target | null = null;
    const light = (el: Element | null) => { if (lit !== el) { lit?.removeAttribute("data-over"); el?.setAttribute("data-over", ""); lit = el; } };
    const move = (ev: PointerEvent) => {
      if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; on = true; document.body.classList.add("dragging-row"); }
      setGhost({ text, x: ev.clientX, y: ev.clientY });
      const at = document.elementFromPoint(ev.clientX, ev.clientY), scroll = at?.closest(".s-boxes");
      if (scroll) { const r = scroll.getBoundingClientRect(); if (ev.clientY < r.top + 12) scroll.scrollTop -= 10; else if (ev.clientY > r.bottom - 12) scroll.scrollTop += 10; } // only right at the edge, or the target runs away
      const tile = at?.closest<HTMLElement>("[data-tile]"), b = at?.closest<HTMLElement>("[data-box]"), folder = tile && findNode(now.current, tile.dataset.tile!)?.children ? tile.dataset.tile! : null;
      // on a folder: into it; on another item: in front of it; anywhere else in a box: at its end
      target = folder ? { to: folder } : tile ? { to: null, before: tile.dataset.tile } : b ? { to: b.dataset.box || null } : null;
      light(folder || tile ? tile! : b ?? null);
    };
    const end = () => { stop.current = undefined; removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", end); removeEventListener("keydown", key, true); light(null); document.body.classList.remove("dragging-row"); setGhost(null); };
    const up = () => {
      const t = target, was = on;
      end();
      if (!was) return;
      const swallow = (c: Event) => { c.stopPropagation(); c.preventDefault(); }; // letting go is not a click
      addEventListener("click", swallow, true); setTimeout(() => removeEventListener("click", swallow, true), 0);
      if (t) drop(t);
    };
    const key = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopPropagation(); end(); } };
    stop.current = end;
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", end); addEventListener("keydown", key, true);
  };
  return { carry, ghost: ghost && createPortal(<div className="drag-ghost" style={{ left: ghost.x + 10, top: ghost.y + 6 }}>{ghost.text}</div>, document.body) };
}

export interface Steps { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean }
interface Props { menu: NodeT[]; /** `about`: changes about the same thing shortly after each other count as one. */ set: (menu: NodeT[], about?: string) => void; steps: Steps; /** The marked folder; null for the ring itself. */ at: string | null; setAt: (id: string | null) => void; /** With its picture. */ show: (n: NodeT) => NodeT }
export function Folders({ menu, set, steps, at, setAt, show }: Props) {
  const [sel, setSel] = useState<string[]>([]), [fresh, setFresh] = useState<string | null>(null), box = useRef<HTMLDivElement>(null), { carry, ghost } = useCarry(menu);
  const now = useRef({ menu, set });
  now.current = { menu, set };
  const chosen = sel.filter((id) => findNode(menu, id)), folders = foldersOf(menu);
  // a new folder asks for its name
  useEffect(() => { if (!fresh) return; const i = box.current?.querySelector<HTMLInputElement>(`[data-name="${fresh}"]`); i?.scrollIntoView({ block: "nearest" }); i?.focus(); i?.select(); setFresh(null); }, [fresh]);

  // the bar that comes up must not cover what was just clicked
  const newest = chosen.at(-1);
  useEffect(() => { if (newest) box.current?.querySelector(`[data-tile="${newest}"]`)?.scrollIntoView({ block: "nearest" }); }, [newest]);

  const send = (ids: string[], t: Target) => { now.current.set(moveAll(now.current.menu, ids, t.to, t.before)); setSel([]); };
  const create = (ids: string[]) => {
    const id = uniqueId(menu, "folder");
    set(moveAll(addNode(menu, null, { id, label: "New folder", icon: "Folder", children: [] }), ids, id));
    setSel([]); setAt(id); setFresh(id);
  };
  const remove = () => { set(chosen.reduce(removeNode, menu)); setSel([]); };
  const fits = (to: string) => chosen.every((id) => id !== to && !findNode(findNode(menu, id)?.children ?? [], to));
  const tiles = (l: NodeT[], empty: string) => (
    <div className="s-tiles">
      {l.map((n) => {
        const on = chosen.includes(n.id), all = n.children ? ` and the ${n.children.length} in it` : "";
        return (
          <span key={n.id} data-tile={n.id} data-on={on || undefined} className="s-chip" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="s-grip grab" aria-pressed={on} title={name(n)}
              onPointerDown={(e) => { const ids = on ? chosen : [n.id]; carry(e, ids.length > 1 ? `${ids.length} items` : name(n), (t) => send(ids, t)); }}
              onClick={() => setSel(on ? chosen.filter((x) => x !== n.id) : [...chosen, n.id])}><Sym n={show(n)} size={20} /><span className="s-name">{name(n)}</span>{n.children && <em>{n.children.length}</em>}</button>
            {on && <button type="button" className="s-x" aria-label={`Remove ${name(n)}${all}`} title={`Remove ${name(n)}${all}`} onClick={() => { set(removeNode(menu, n.id)); setSel(chosen.filter((x) => x !== n.id)); }}><X size={14} strokeWidth={2.4} /></button>}
          </span>);
      })}
      {!l.length && <p>{empty}</p>}
    </div>
  );
  const here = <i className="s-here">New things go here</i>;
  return (
    <div className="s-build" onKeyDown={(e) => { if (e.key === "Delete" && chosen.length && !(e.target as HTMLElement).closest("input")) remove(); }}>
      <div className="s-top">
        <button type="button" className="btn s-new" onClick={() => create([])}><FolderPlus size={16} /> New folder</button>
        <button type="button" className="btn" disabled={!steps.canUndo} title="Undo (Ctrl+Z)" aria-label="Undo" onClick={steps.undo}><Undo2 size={16} /></button>
        <button type="button" className="btn" disabled={!steps.canRedo} title="Redo (Ctrl+Y)" aria-label="Redo" onClick={steps.redo}><Redo2 size={16} /></button>
      </div>
      <div className="s-boxes" ref={box}>
        <section data-box="" data-at={at === null || undefined} onClick={() => setAt(null)}><header><button type="button" className="s-mark" aria-pressed={at === null}>On the ring</button>{at === null && here}</header>{tiles(menu, "Nothing yet. Click something on the left.")}</section>
        {folders.map(({ node: f, up }) => (
          <section key={f.id} data-box={f.id} data-at={at === f.id || undefined} onClick={() => setAt(f.id)}>
            <header><Folder size={16} aria-hidden="true" />{up.length > 0 && <small title={up.join(" › ")}>{up.at(-1)} ›</small>}<input data-name={f.id} value={f.label ?? ""} placeholder="Name" aria-label={`Name of the folder ${name(f)}`} spellCheck={false} onFocus={() => setAt(f.id)} onChange={(e) => set(mapNode(menu, f.id, (n) => ({ ...n, label: e.target.value })), `name:${f.id}`)} onBlur={() => { if (!f.label?.trim()) set(mapNode(menu, f.id, (n) => ({ ...n, label: "Folder" })), `name:${f.id}`); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
              <button type="button" className="icon-btn" aria-label={f.children!.length ? `Unpack ${name(f)}` : `Remove ${name(f)}`} title={f.children!.length ? "Unpack: take the folder away and keep what is in it" : "Remove this empty folder"} onClick={(e) => { e.stopPropagation(); if (at === f.id) setAt(null); set(unpack(menu, f.id)); }}>{f.children!.length ? <PackageOpen size={17} /> : <X size={17} />}</button></header>
            {at === f.id && here}
            {tiles(f.children!, at === f.id ? "Empty. Click something on the left." : "Empty. Drag something here.")}
          </section>))}
        {!folders.length && <button type="button" className="s-first" onClick={() => create([])}><FolderPlus size={22} strokeWidth={1.6} aria-hidden="true" /><span><b>Make your first folder</b>Such as Work, Chat or Servers. Then click the apps that belong in it.</span></button>}
      </div>
      {chosen.length > 0 && (
        <div className="s-send" role="toolbar" aria-label="What to do with what is chosen">
          <b>{chosen.length} chosen</b>
          <select aria-label="Move to" value="" onChange={(e) => send(chosen, { to: e.target.value === "ring" ? null : e.target.value.slice(1) })}><option value="" disabled>Move to…</option><option value="ring">The ring</option>{folders.filter(({ node: f }) => fits(f.id)).map(({ node: f, up }) => <option key={f.id} value={"#" + f.id}>{[...up, name(f)].join(" › ")}</option>)}</select>
          <button type="button" className="icon-btn" aria-label="Put them in a new folder" title="Put them in a new folder" onClick={() => create(chosen)}><FolderPlus size={17} /></button>
          <button type="button" className="icon-btn" aria-label="Remove" title="Remove from the ring" onClick={remove}><Trash2 size={17} /></button>
          <button type="button" className="icon-btn" aria-label="Choose nothing" title="Choose nothing" onClick={() => setSel([])}><X size={17} /></button>
        </div>
      )}
      {ghost}
    </div>
  );
}
