import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Folder } from "lucide-react";
import { missing } from "../lib/checks";
import type { LookId } from "../lib/looks";
import { findNode, locate, pathTo, type DropPos } from "../lib/treeOps";
import type { NodeT } from "../lib/types";
import { cardFill } from "../looks/fan";
import { colourOf, inkOn, plain } from "../looks/palette";
import { iconByName } from "../ui/Glyph";
import { useImage } from "../ui/useImage";

/** Drag-and-drop wiring shared by every item on the page (pointer based: press and hold, then move). */
export interface Dnd {
  dragId: string | null;
  drop: { id: string; pos: DropPos } | null;
  press: (e: React.PointerEvent, node: NodeT) => void;
}
export interface BrowserProps {
  menu: NodeT[];
  sel: string | null;
  onSel: (id: string) => void;
  dnd: Dnd;
  collapsed: Set<string>;
  onToggle: (id: string) => void;
  dark: boolean;
}

const isFolder = (n: NodeT) => Array.isArray(n.children);
const name = (n: NodeT) => n.label ?? n.id;

/** What makes an element stand for an item: a click selects it, it can be dragged, and others can be dropped on it. `axis`: neighbours are next to it (x) or below it (y). */
function handle(p: BrowserProps, n: NodeT, axis: "x" | "y", cls: string) {
  const d = p.dnd.drop?.id === n.id ? ` drop-${p.dnd.drop.pos}` : "";
  return {
    "data-row-id": n.id, "data-axis": axis, className: `${cls} grab${p.sel === n.id ? " on" : ""}${p.dnd.dragId === n.id ? " dragging" : ""}${d}`,
    onClick: () => p.onSel(n.id), onPointerDown: (e: React.PointerEvent) => p.dnd.press(e, n), "aria-current": p.sel === n.id || undefined,
  };
}
const Todo = ({ n }: { n: NodeT }) => { const m = missing(n); return m ? <span className="todo" title={`Not finished yet: ${m}`}>!</span> : null; };

export function Symbol({ n, size }: { n: NodeT; size: number }) {
  const url = useImage(n.display?.startsWith("icon") || n.display === "text" ? undefined : n.image), Icon = iconByName(n.icon) ?? (isFolder(n) ? Folder : undefined);
  if (url) return <img src={url} alt="" width={size} height={size} style={{ objectFit: "contain" }} draggable={false} />;
  return Icon ? <Icon size={size} strokeWidth={1.7} /> : <span style={{ fontSize: size * 0.85, lineHeight: 1 }}>{n.icon && !/^[\w-]+$/.test(n.icon) ? n.icon : [...name(n)][0]}</span>;
}

// ---------------- Quiet, Ferro: a tree ----------------
function Row({ n, depth, p }: { n: NodeT; depth: number; p: BrowserProps }) {
  const folder = isFolder(n), open = !p.collapsed.has(n.id);
  return (
    <>
      <div {...handle(p, n, "y", "tree-row")} role="treeitem" aria-level={depth + 1} aria-selected={p.sel === n.id} aria-expanded={folder ? open : undefined} tabIndex={0} style={{ paddingLeft: `calc(var(--row-pad, 8px) + ${depth * 18}px)` }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); p.onSel(n.id); }
          if (folder && ((e.key === "ArrowRight" && !open) || (e.key === "ArrowLeft" && open))) { e.preventDefault(); p.onToggle(n.id); }
        }}>
        <span className="twisty" onClick={(e) => { e.stopPropagation(); folder && p.onToggle(n.id); }}>{folder ? (open ? <ChevronDown size={14} /> : <ChevronRight size={14} />) : null}</span>
        <span className="tree-icon"><Symbol n={n} size={16} /></span>
        <span className="tree-label">{name(n)}</span>
        <Todo n={n} />
        {folder && <span className="badge">{n.children!.length}</span>}
      </div>
      {folder && open && n.children!.map((c) => <Row key={c.id} n={c} depth={depth + 1} p={p} />)}
    </>
  );
}
const Tree = (p: BrowserProps) => <div role="tree">{p.menu.map((n) => <Row key={n.id} n={n} depth={0} p={p} />)}</div>;

// ---------------- Detent: the keys of one ring at a time ----------------
function Keys(p: BrowserProps) {
  const [level, setLevel] = useState<string | null>(null);
  useEffect(() => { setLevel(p.sel ? locate(p.menu, p.sel)?.parent ?? null : null); }, [p.sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const folder = level ? findNode(p.menu, level) : null, list = folder?.children ?? p.menu;
  const up = folder ? locate(p.menu, folder.id)?.parent ?? null : null, chosen = p.sel ? findNode(p.menu, p.sel) : null;
  return (
    <>
      <div className="crumb">
        {folder ? <button type="button" className="btn" onClick={() => { setLevel(up); p.onSel(folder.id); }}><ArrowLeft size={15} /> {name(folder)}</button> : <b>Main ring</b>}
        <span className="spacer" />
        {chosen && isFolder(chosen) && level !== chosen.id && <button type="button" className="btn" onClick={() => (chosen.children!.length ? p.onSel(chosen.children![0].id) : setLevel(chosen.id))}>Look inside {name(chosen)}</button>}
      </div>
      <div className="keys">
        {list.map((n) => (
          <button type="button" key={n.id} {...handle(p, n, "x", "key" + (isFolder(n) ? " folder" : ""))} style={n.color ? { ["--key-on" as string]: n.color } : undefined}
            onDoubleClick={() => { if (isFolder(n) && n.children!.length) p.onSel(n.children![0].id); }}>
            <i><Symbol n={n} size={22} /></i><span>{name(n)}</span><Todo n={n} />
          </button>
        ))}
        {list.length === 0 && <p className="muted">Nothing on this ring yet. Add an item to it.</p>}
      </div>
    </>
  );
}

// ---------------- Headline: a wall of words ----------------
function Words(p: BrowserProps) {
  const chain: NodeT[] = (p.sel ? [...pathTo(p.menu, p.sel), p.sel] : []).map((id) => findNode(p.menu, id)!).filter((n) => n && isFolder(n));
  const word = (n: NodeT) => {
    const [bg, ink] = n.color ? [n.color, inkOn(plain(n.color))] : colourOf(p.menu, n.id);
    return <button type="button" key={n.id} {...handle(p, n, "y", "word" + (chain.includes(n) && p.sel !== n.id ? " way" : ""))} style={{ ["--c" as string]: bg, ["--i" as string]: ink }}><span>{name(n)}</span><Todo n={n} />{isFolder(n) && <em>{n.children!.length}<ChevronRight size={18} strokeWidth={2.6} /></em>}</button>;
  };
  return (
    <div className="words">
      <div className="word-row main"><small>On the ring</small>{p.menu.map(word)}</div>
      {chain.map((f) => <div key={f.id} className="word-row"><small>In {name(f)}</small>{f.children!.length ? f.children!.map(word) : <span className="muted">Nothing yet</span>}</div>)}
    </div>
  );
}

// ---------------- Fan: a rack of paint cards ----------------
function Rack(p: BrowserProps) {
  const open = p.sel ? pathTo(p.menu, p.sel)[0] ?? p.sel : null;
  const strip = (n: NodeT, place: number, step: number, tint?: string): ReactNode => {
    const on = p.sel === n.id, own = n.color ?? tint;
    return (
      <div key={n.id} className={"card-group" + (isFolder(n) ? " sub" : "")}>
        <button type="button" {...handle(p, n, "y", "card strip")} style={{ background: own ?? cardFill(place, step, on, p.dark), color: own ? inkOn(plain(own)) : undefined }}>
          <Symbol n={n} size={16} /><span>{name(n)}</span><Todo n={n} />
        </button>
        {n.children?.map((c, i) => strip(c, place, Math.min(5, step + 1 + i * 0.6), own))}
      </div>
    );
  };
  return (
    <div className="rack">
      {p.menu.map((n, i) => {
        const on = p.sel === n.id;
        return [
          <button key={n.id} type="button" {...handle(p, n, "x", "card head" + (open === n.id && isFolder(n) ? " open" : ""))} style={{ background: n.color ?? cardFill(i, 0, on, p.dark), color: n.color ? inkOn(plain(n.color)) : undefined }}>
            <Symbol n={n} size={22} /><span>{name(n)}</span><Todo n={n} />{isFolder(n) && <em>{n.children!.length}</em>}
          </button>,
          open === n.id && isFolder(n) && (
            <div key={n.id + "/"} className="tray" style={{ background: n.color ?? cardFill(i, 3, false, p.dark), color: n.color ? inkOn(plain(n.color)) : undefined }}>
              <small>Inside {name(n)}</small>
              <div>{n.children!.map((c, k) => strip(c, i, Math.min(5, 1 + k * 0.6), n.color))}{!n.children!.length && <span className="card-empty">Empty folder</span>}</div>
            </div>
          ),
        ];
      })}
    </div>
  );
}

export function Browser({ skin, ...p }: BrowserProps & { skin: LookId }) {
  if (p.menu.length === 0) return <p className="muted pad">The menu is empty. Add your first item.</p>;
  switch (skin) {
    case "detent": return <Keys {...p} />;
    case "headline": return <Words {...p} />;
    case "fan": return <Rack {...p} />;
    default: return <Tree {...p} />;
  }
}
