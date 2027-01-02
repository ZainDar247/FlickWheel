/** The list of an item that opens several things, and the search box that fills it. */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, Check, FileSearch, FolderOpen, Globe, GripVertical, Plus, Search, X } from "lucide-react";
import { findApps, withApp } from "../lib/apps";
import { bridge, type InstalledApp } from "../lib/bridge";
import { searchMenu } from "../lib/search";
import type { NodeT, OneAction, Step } from "../lib/types";
import { describe } from "../looks/items";
import { siteOf } from "../setup/plan";
import { AppIcon } from "./AppPicker";
import { Sym } from "./rooms/kit";

const asNode = (s: Step, i = 0): NodeT => ({ id: `step-${i}`, label: s.label, icon: s.icon, image: s.image, action: s.action });
const one = (n: NodeT): n is NodeT & { action: OneAction } => !n.children && !!n.action && ["open", "rdp", "run", "url"].includes(n.action.type);
const fileName = (p: string) => p.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || p;
/** An item of the ring as something in the list. */
export const stepOf = (n: NodeT & { action: OneAction }): Step => ({ label: n.label ?? n.id, ...(n.icon ? { icon: n.icon } : {}), ...(n.image ? { image: n.image } : {}), action: structuredClone(n.action) });
export const fileStep = (path: string): Step => (/\.rdp$/i.test(path) ? { label: fileName(path).replace(/\.rdp$/i, ""), icon: "Monitor", action: { type: "rdp", file: path } } : { label: fileName(path).replace(/\.(exe|lnk)$/i, ""), icon: /\.\w{1,5}$/.test(path) ? "FileText" : "Folder", action: { type: "open", path } });
/** Everything that opens one thing, with the folders around it. */
function usable(menu: NodeT[], self: string, where: string[] = []): { node: NodeT & { action: OneAction }; where: string[] }[] {
  return menu.flatMap((n) => (n.children ? usable(n.children, self, [...where, n.label ?? n.id]) : one(n) && n.id !== self ? [{ node: n, where }] : []));
}

function StepPicker({ menu, self, steps, add, onClose }: { menu: NodeT[]; self: string; steps: Step[]; add: (s: Step) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), [q, setQ] = useState(""), [apps, setApps] = useState<InstalledApp[] | null>(null), [err, setErr] = useState<string | null>(null);
  useEffect(() => { dialog.current!.showModal(); dialog.current!.querySelector("input")!.focus(); bridge.installedApps().then(setApps).catch((e) => { setApps([]); setErr((e as Error).message); }); }, []);
  const all = useMemo(() => usable(menu, self), [menu, self]), text = q.trim();
  const mine = useMemo(() => { if (!text) return all; const hits = new Set(searchMenu(all.map((x) => x.node), text).map((f) => f.node)); return all.filter((x) => hits.has(x.node)); }, [all, text]);
  const found = useMemo(() => findApps(apps ?? [], text), [apps, text]), site = /^[a-z]:[\\/]|^\\\\/i.test(text) ? null : siteOf(text), path = /^([a-z]:[\\/]|\\\\).+/i.test(text) ? text : null;
  const has = (a: OneAction) => steps.some((s) => JSON.stringify(s.action) === JSON.stringify(a));
  const addApp = async (a: InstalledApp) => { const n = withApp({ id: "x" }, a, await bridge.keepAppIcon(a).catch(() => null)); add(stepOf({ ...n, id: "x" } as NodeT & { action: OneAction })); };
  const put = (s: Step) => { add(s); setQ(""); dialog.current!.querySelector("input")!.focus(); };
  const mark = (on: boolean) => <i className="in-list">{on ? <><Check size={14} strokeWidth={2.6} /> in the list</> : <Plus size={16} />}</i>;
  return createPortal(
    <dialog ref={dialog} className="help apps steps-pick" aria-label="Add what it opens" onClose={(e) => { e.stopPropagation(); onClose(); }} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="help-head"><h3>Add what it opens</h3><button type="button" className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={() => dialog.current?.close()}><X size={18} /></button></div>
      <label className="guide-search"><Search size={16} /><input value={q} placeholder="A name, a web address or a folder" aria-label="Search, or type an address" spellCheck={false} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); if (path) put(fileStep(path)); else if (site && !mine.length && !found.length) put({ label: site.label, icon: "Globe", action: { type: "url", url: site.url } }); else if (text && mine[0]) put(stepOf(mine[0].node)); else if (text && found[0]) { void addApp(found[0]); setQ(""); } }} /></label>
      <div className="app-list">
        {site && <button type="button" onClick={() => put({ label: site.label, icon: "Globe", action: { type: "url", url: site.url } })}><span className="app-icon"><Globe size={20} /></span><span>The website <b>{text}</b></span>{mark(false)}</button>}
        {path && <button type="button" onClick={() => put(fileStep(path))}><span className="app-icon"><FolderOpen size={20} /></span><span>Open <b>{path}</b></span>{mark(false)}</button>}
        {mine.length > 0 && <h4>On your ring</h4>}
        {mine.map(({ node, where }) => <button type="button" key={node.id} onClick={() => add(stepOf(node))}><span className="app-icon"><Sym n={node} size={22} /></span><span>{node.label ?? node.id}<small>{[...where, describe(node)].join(" › ")}</small></span>{mark(has(node.action))}</button>)}
        {(found.length > 0 || !apps) && <h4>Apps on this PC</h4>}
        {found.map((a) => <button type="button" key={a.path} onClick={() => void addApp(a)}><AppIcon app={a} /><span>{a.name}</span>{mark(has({ type: "open", path: a.path }))}</button>)}
        {!apps && <p className="muted">Looking for your apps…</p>}
        {err && <p className="field-hint warn">{err}</p>}
        {apps && !mine.length && !found.length && !site && !path && <p className="muted">Nothing is called “{text}”. For a website type its address, such as github.com.</p>}
      </div>
      <div className="steps-foot"><button type="button" className="btn" onClick={() => void bridge.pickFile({ title: "Choose a file" }).then((p) => { if (p) add(fileStep(p)); })}><FileSearch size={15} /> Browse for a file…</button><span>{steps.length ? `${steps.length} in the list` : ""}</span><button type="button" className="btn primary" onClick={() => dialog.current?.close()}>Done</button></div>
    </dialog>, document.body);
}

interface Props { steps: Step[]; menu: NodeT[]; /** The item that is being edited. */ self: string; onChange: (s: Step[]) => void }
export function StepsEditor({ steps, menu, self, onChange }: Props) {
  const [open, setOpen] = useState(false), [drag, setDrag] = useState<number | null>(null), [over, setOver] = useState<number | null>(null), now = useRef(steps);
  now.current = steps;
  const set = (s: Step[]) => { now.current = s; onChange(s); }; // two clicks can come before the next drawing
  const move = (from: number, to: number) => { if (to < 0 || to >= steps.length || from === to) return; const s = [...steps]; s.splice(to, 0, ...s.splice(from, 1)); set(s); };
  return (
    <div className="steps">
      <ol>
        {steps.map((s, i) => (
          <li key={i} draggable data-over={over === i && drag !== i ? (drag! < i ? "after" : "before") : undefined} data-drag={drag === i || undefined}
            onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", s.label ?? ""); setDrag(i); }} onDragOver={(e) => { if (drag === null) return; e.preventDefault(); setOver(i); }} onDrop={(e) => { e.preventDefault(); if (drag !== null) move(drag, i); }} onDragEnd={() => { setDrag(null); setOver(null); }}>
            <GripVertical size={15} className="grip" aria-hidden="true" /><Sym n={asNode(s, i)} size={20} /><span>{s.label ?? describe(asNode(s))}<small>{describe(asNode(s))}</small></span>
            <button type="button" className="icon-btn" aria-label={`${s.label} earlier`} title="Earlier" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={15} /></button>
            <button type="button" className="icon-btn" aria-label={`${s.label} later`} title="Later" disabled={i === steps.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={15} /></button>
            <button type="button" className="icon-btn" aria-label={`Remove ${s.label}`} title="Remove from the list" onClick={() => set(steps.filter((_, j) => j !== i))}><X size={15} /></button>
          </li>))}
      </ol>
      <button type="button" className="btn steps-add" onClick={() => setOpen(true)}><Plus size={15} /> {steps.length ? "Add another" : "Add what it opens"}</button>
      {open && <StepPicker menu={menu} self={self} steps={steps} add={(s) => set([...now.current, s])} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** For the designs that have room for one line: says what is in the list, and opens it. */
export function StepsButton(p: Props) {
  const [open, setOpen] = useState(false), dialog = useRef<HTMLDialogElement>(null), names = p.steps.map((s) => s.label ?? describe(asNode(s)));
  useEffect(() => { if (open) dialog.current!.showModal(); }, [open]);
  return (
    <>
      <button type="button" className="btn steps-btn" title={names.join(", ")} onClick={() => setOpen(true)}><span>{names.length ? names.join(", ") : "Add what it opens…"}</span></button>
      {open && createPortal(
        <dialog ref={dialog} className="help apps steps-dialog" aria-label="What it opens" onClose={(e) => { if (e.target === dialog.current) setOpen(false); }} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
          <div className="help-head"><h3>Opens, in this order</h3><button type="button" className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={() => dialog.current?.close()}><X size={18} /></button></div>
          <div className="steps-body"><StepsEditor {...p} /></div>
          <div className="steps-foot"><span /><button type="button" className="btn primary" onClick={() => dialog.current?.close()}>Done</button></div>
        </dialog>, document.body)}
    </>
  );
}
