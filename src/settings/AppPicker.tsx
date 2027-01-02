import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LayoutGrid, Search, X } from "lucide-react";
import { bridge, type InstalledApp } from "../lib/bridge";
import { findApps, withApp } from "../lib/apps";
import type { NodeT } from "../lib/types";

/** The icon of an app, asked for when its row comes into view: a PC has hundreds of them. */
const icons = new Map<string, string | null>();
/** The icon as a data: URL; asked for once. */
export const appIcon = (path: string): Promise<string | null> => (icons.has(path) ? Promise.resolve(icons.get(path)!) : bridge.appIcon(path).catch(() => null).then((u) => { icons.set(path, u); return u; }));
export function AppIcon({ app }: { app: InstalledApp }) {
  const box = useRef<HTMLSpanElement>(null), [url, setUrl] = useState(icons.get(app.path));
  useEffect(() => {
    if (icons.has(app.path)) return setUrl(icons.get(app.path));
    let live = true;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      void appIcon(app.path).then((u) => { if (live) setUrl(u); });
    });
    seen.observe(box.current!);
    return () => { live = false; seen.disconnect(); };
  }, [app.path]);
  return <span ref={box} className="app-icon" aria-hidden="true">{url ? <img src={url} alt="" /> : url === null ? [...app.name][0]?.toUpperCase() : null}</span>;
}

function AppDialog({ onPick, onClose }: { onPick: (a: InstalledApp) => Promise<void>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), list = useRef<HTMLDivElement>(null);
  const [apps, setApps] = useState<InstalledApp[] | null>(null), [err, setErr] = useState<string | null>(null), [q, setQ] = useState(""), [at, setAt] = useState(0), [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current!.showModal(); dialog.current!.querySelector("input")!.focus(); bridge.installedApps().then(setApps).catch((e) => setErr((e as Error).message)); }, []);
  const found = useMemo(() => findApps(apps ?? [], q), [apps, q]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [at, found]);
  const pick = async (a?: InstalledApp) => { if (!a || busy) return; setBusy(true); try { await onPick(a); } finally { dialog.current?.close(); } };
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (d && found.length) { e.preventDefault(); setAt((i) => (i + d + found.length) % found.length); }
    else if (e.key === "Enter") { e.preventDefault(); void pick(found[at]); }
  };
  return createPortal(
    <dialog ref={dialog} className="help apps" aria-label="Choose an app" onClose={onClose} onKeyDown={key} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="help-head"><h3>Choose an app</h3><button type="button" className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={() => dialog.current?.close()}><X size={18} /></button></div>
      <label className="guide-search"><Search size={16} /><input value={q} placeholder="Type a name" aria-label="Search your apps" role="combobox" aria-expanded="true" aria-controls="app-list" aria-activedescendant={found[at] ? `app-${at}` : undefined} spellCheck={false} onChange={(e) => { setQ(e.target.value); setAt(0); }} /></label>
      <div className="app-list" id="app-list" role="listbox" aria-label="Installed apps" ref={list}>
        {found.map((a, i) => <button type="button" tabIndex={-1} id={`app-${i}`} key={a.path} role="option" aria-selected={i === at} disabled={busy} onClick={() => void pick(a)}><AppIcon app={a} />{a.name}</button>)}
        {err ? <p className="field-hint warn">{err} Use Browse instead.</p> : !apps ? <p className="muted">Looking for your apps…</p> : !found.length && <p className="muted">{q ? `No app is called “${q}”. Use Browse to pick its file instead.` : "No apps were found. Use Browse instead."}</p>}
      </div>
    </dialog>, document.body);
}

/** Opens the list of installed apps and fills in the item. */
export function AppButton({ node, patch }: { node: NodeT; patch: (p: Partial<NodeT>) => void }) {
  const [open, setOpen] = useState(false), latest = useRef({ node, patch });
  latest.current = { node, patch };
  return (
    <>
      <button type="button" className="btn apps-btn" title="Choose one of your installed apps" onClick={(e) => { e.preventDefault(); setOpen(true); }}><LayoutGrid size={14} /> Apps…</button>
      {open && <AppDialog onClose={() => setOpen(false)} onPick={async (a) => { const image = await bridge.keepAppIcon(a).catch(() => null); latest.current.patch(withApp(latest.current.node, a, image)); }} />}
    </>
  );
}
