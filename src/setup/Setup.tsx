/** The first thing a new user sees: building a ring of their own, and how to open it. Whoever already has a menu never gets here. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Folder, FolderPlus, Globe, LayoutGrid, Monitor, Plus, Search, X } from "lucide-react";
import { NAME } from "../lib/brand";
import { bridge, type InstalledApp, type RdpDir } from "../lib/bridge";
import { findApps } from "../lib/apps";
import { clash, takesOverTyping } from "../lib/checks";
import { findNode, locate } from "../lib/treeOps";
import { packTriggers, triggerSummary, type Config, type NodeT } from "../lib/types";
import { LivePreview } from "../looks/LookRing";
import { AppIcon, appIcon } from "../settings/AppPicker";
import { keyName } from "../settings/Tabs";
import { Folders, name, useCarry } from "./Folders";
import { useHistory } from "./history";
import { appAction, holdsAny, itemFor, putApp, putServers, putSite, ROOMY, siteOf, suggest, takeOut, takeOutServers, triggersFor, withoutEmpty, withPictures, type Site, type Ways } from "./plan";
import "./setup.css";

function Tick({ on, set, children, wide }: { on: boolean; set: (on: boolean) => void; children: ReactNode; wide?: boolean }) {
  return <button type="button" role="checkbox" aria-checked={on} className={"s-tile" + (wide ? " wide" : "")} onClick={() => set(!on)}>{children}<i className="s-box" aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</i></button>;
}

export function Setup({ start, done, skip }: { start: Config; done: () => void; skip: () => void }) {
  const [step, setStep] = useState(1), head = useRef<HTMLHeadingElement>(null);
  const [light] = useState(() => matchMedia("(prefers-color-scheme: light)").matches);

  // ---------------- 1: what is on the ring, and in which folder
  const hist = useHistory<{ menu: NodeT[]; dirs: RdpDir[] }>({ menu: [], dirs: [] }), { menu } = hist.now, { undo, redo } = hist;
  const setMenu = (menu: NodeT[], about?: string) => hist.set((x) => ({ ...x, menu }), about);
  const [at, setAt] = useState<string | null>(null), to = at && findNode(menu, at)?.children ? at : null;
  const [kind, setKind] = useState<"apps" | "sites" | "servers">("apps"), { carry, ghost } = useCarry(menu);
  const [apps, setApps] = useState<InstalledApp[] | null>(null), [err, setErr] = useState<string | null>(null), [q, setQ] = useState(""), [images, setImages] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    Promise.all([bridge.installedApps(), bridge.defaultApps().catch(() => [])])
      .then(([all, own]) => { if (!live) return; const s = suggest(all, own); setApps(s.apps); hist.fill((x) => ({ ...x, menu: s.apps.slice(0, s.ticked).reduce((m, a) => putApp(m, null, a), x.menu) })); })
      .catch((e) => { if (live) { setApps([]); setErr((e as Error).message); } });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (step !== 1) return;
    const h = (e: KeyboardEvent) => {
      // inside a text field Ctrl+Z keeps its usual meaning
      if (!e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === "y" || k === "z") { e.preventDefault(); redo(); }
    };
    addEventListener("keydown", h);
    return () => removeEventListener("keydown", h);
  }, [step, undo, redo]);
  const picked = useMemo(() => (apps ?? []).filter((a) => itemFor(menu, appAction(a))), [apps, menu]);
  useEffect(() => { for (const a of picked) if (!(a.path in images)) void appIcon(a.path).then((u) => { if (u) setImages((m) => (m[a.path] ? m : { ...m, [a.path]: u })); }); }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  const [only, setOnly] = useState(false), shown = useMemo(() => findApps(only ? picked : apps ?? [], q), [apps, picked, only, q]);
  /** Where an app is: undefined for nowhere, otherwise the folder (null: the ring). */
  const whereIs = (a: InstalledApp) => { const n = itemFor(menu, appAction(a)); return n ? locate(menu, n.id)!.parent : undefined; };
  const drop = (a: InstalledApp) => setMenu(takeOut(menu, [appAction(a)]));
  /** Click: into the marked folder; once it is there, out again. Among the selected ones it always takes it out. */
  const pick = (a: InstalledApp) => setMenu(only || whereIs(a) === to ? takeOut(menu, [appAction(a)]) : putApp(menu, to, a));

  const [address, setAddress] = useState(""), [notSite, setNotSite] = useState(false), sites: Site[] = [];
  const walk = (l: NodeT[]) => { for (const n of l) if (n.children) walk(n.children); else if (n.action?.type === "url") sites.push({ label: name(n), url: n.action.url }); };
  walk(menu);
  const addSite = () => { const s = siteOf(address); if (!s) return setNotSite(!!address.trim()); setMenu(putSite(menu, to, s)); setAddress(""); };
  // one whose items were all removed on the right is gone from the list as well
  const dirs = hist.now.dirs.filter((d) => !d.files.length || holdsAny(menu, d)), [dirErr, setDirErr] = useState<string | null>(null), latest = useRef({ menu, to });
  latest.current = { menu, to };
  const addDirs = () => { setDirErr(null); bridge.pickRdpFolders().then((l) => hist.set((x) => ({ menu: putServers(x.menu, latest.current.to, l), dirs: [...x.dirs.filter((d) => !l.some((n) => n.dir === d.dir)), ...l] }))).catch((e) => setDirErr((e as Error).message)); };
  const into = to ? `“${name(findNode(menu, to)!)}”` : "the ring";

  // ---------------- 2: opening it
  const [ways, setWays] = useState<Ways>({ keyboard: true, shortcut: "Ctrl+Shift+Z", wheel: false, side: false, sideButton: "back" }), [rec, setRec] = useState(false);
  const way = (p: Partial<Ways>) => setWays((w) => ({ ...w, ...p }));
  const [startup, setStartup] = useState<boolean | null>(null), [tried, setTried] = useState<string | null>(null);
  useEffect(() => { bridge.getAutostart().then(setStartup).catch(() => {}); }, []);
  useEffect(() => {
    if (!rec) return;
    const h = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === "Escape") return setRec(false);
      const k = keyName(e);
      if (!k) return;
      way({ shortcut: [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt", e.metaKey && "Super", k].filter(Boolean).join("+"), keyboard: true });
      setRec(false);
    };
    addEventListener("keydown", h, true);
    return () => removeEventListener("keydown", h, true);
  }, [rec]);

  const full = useMemo(() => withPictures(withoutEmpty(menu), images), [menu, images]);
  const triggers = useMemo(() => triggersFor(ways), [ways]), typing = ways.keyboard && takesOverTyping(ways.shortcut);
  const cfg = useMemo<Config>(() => ({
    ...start, menu: full, trigger: triggers.length ? packTriggers(triggers) : start.trigger,
    behavior: { ...start.behavior, activation: "click" }, theme: { ...start.theme, look: "quiet", mode: light ? "light" : "dark" },
  }), [start, full, triggers, light]);
  const ready = triggers.length > 0 && !typing;

  useEffect(() => { const d = document.documentElement.dataset; d.theme = light ? "light" : "dark"; d.settingsLook = "quiet"; }, [light]);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus(); }, [step]);

  // on the last step the real shortcut opens the real ring with this menu; choosing something only says what it would open
  const [practising, setPractising] = useState(false), [problem, setProblem] = useState<string | null>(null), json = JSON.stringify(cfg);
  useEffect(() => {
    if (step !== 2 || !ready || rec) return;
    const t = setTimeout(() => bridge.practice(full.length ? json : JSON.stringify({ ...cfg, menu: start.menu })).then(() => { setPractising(true); setProblem(null); }).catch((e) => { setPractising(false); setProblem((e as Error).message); }), 200);
    return () => clearTimeout(t);
  }, [step, json, ready, rec]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === 2) return () => { setPractising(false); void bridge.endPractice().catch(() => {}); }; }, [step]);
  useEffect(() => { const off = bridge.on<{ label: string }>("practice:chosen", (p) => setTried(p.label)); return () => { off.then((f) => f()); }; }, []);
  useEffect(() => { if (!tried) return; const t = setTimeout(() => setTried(null), 4000); return () => clearTimeout(t); }, [tried]);

  const [busy, setBusy] = useState(false);
  const finish = async () => {
    setBusy(true);
    try {
      // the icons shown so far are only pictures: now each gets a file next to the menu
      const kept: Record<string, string> = {};
      for (const a of picked) if (images[a.path]) { const at = await bridge.keepAppIcon(a).catch(() => null); if (at) kept[a.path] = at; }
      const final = withPictures(withoutEmpty(menu), kept);
      await bridge.saveConfig(JSON.stringify({ ...cfg, menu: final.length ? final : start.menu }, null, 2));
      done();
    } catch (e) { setProblem((e as Error).message); setBusy(false); }
  };
  const flipStartup = () => { const on = !startup; setStartup(on); bridge.setAutostart(on).then(setStartup).catch((e) => { setStartup(!on); setProblem((e as Error).message); }); };

  const caption = step === 1 ? (!full.length ? "Your ring is still empty" : full.length > ROOMY ? `${full.length} items on the first ring. Up to ${ROOMY} are easy to hit, so a folder or two would help.` : "The ring changes along with you. Click a folder on it to look inside.")
    : !ready ? "Tick at least one way to open it." : tried ? <>That would open <b>{tried}</b>.</> : practising ? <><b>Try it now.</b> Use {triggerSummary(cfg)}. Nothing really opens while you practise.</> : "One moment…";

  return (
    <div className="setup" data-step={step}>
      <header><span>Welcome to {NAME}</span><span>Step {step} of 2</span></header>
      <main>
        {step === 1 && <>
          <h1 ref={head} tabIndex={-1}>Make your ring</h1>
          <p>Make a folder for what belongs together, then click what you want in it. You can also drag things, now or later.</p>
          <div className="s-two">
            <div className="s-from">
              <div className="s-kinds" role="tablist" aria-label="What to add">{([["apps", "Apps", LayoutGrid], ["sites", "Websites", Globe], ["servers", "Remote desktops", Monitor]] as const).map(([id, text, I]) => <button type="button" role="tab" key={id} aria-selected={kind === id} onClick={() => setKind(id)}><I size={16} aria-hidden="true" />{text}</button>)}</div>
              {kind === "apps" && <>
                <label className="s-in"><Search size={17} aria-hidden="true" /><input value={q} spellCheck={false} placeholder={apps?.length ? `Search all ${apps.length} apps` : "Search your apps"} aria-label="Search your apps" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && q.trim() && shown[0]) { pick(shown[0]); setQ(""); } }} /></label>
                <div className="s-only" role="radiogroup" aria-label="Which apps to show"><button type="button" role="radio" aria-checked={!only} onClick={() => setOnly(false)}>All</button><button type="button" role="radio" aria-checked={only} onClick={() => setOnly(true)}>Selected <em>{picked.length}</em></button>{only && picked.length > 0 && <span>Click one to remove it</span>}</div>
                <div className="s-apps" role="group" aria-label={`Apps, to put in ${into}`}>
                  {shown.map((a) => { const w = whereIs(a); return <button type="button" role="checkbox" aria-checked={w !== undefined} key={a.path} className="s-tile" title={only ? `Remove ${a.name}` : a.name} onPointerDown={(e) => carry(e, a.name, (t) => setMenu(putApp(latest.current.menu, t.to, a, t.before)))} onClick={() => pick(a)}><AppIcon app={a} /><span>{a.name}{w !== undefined && (only || w !== to) && <small>{w ? `in ${name(findNode(menu, w)!)}` : "on the ring"}</small>}</span><i className="s-box" aria-hidden="true" title={w !== undefined ? `Remove ${a.name}` : undefined} onClick={(e) => { if (w === undefined) return; e.stopPropagation(); drop(a); }}>{w !== undefined && (only ? <X size={14} strokeWidth={3} /> : <Check size={14} strokeWidth={3} />)}</i></button>; })}
                  {!apps && <p>Looking for your apps…</p>}
                  {err && <p className="s-warn">{err} You can add apps later in Settings.</p>}
                  {apps && !err && !shown.length && <p>{q.trim() ? `${only ? "None of the selected apps" : "No app"} is called “${q}”.` : "Nothing selected yet. Press All to choose some."}</p>}
                </div>
              </>}
              {kind === "sites" && <div className="s-list">
                <form className="s-in" onSubmit={(e) => { e.preventDefault(); addSite(); }}><Globe size={17} aria-hidden="true" /><input value={address} autoFocus spellCheck={false} aria-label="Address of a website" placeholder="Such as github.com" onChange={(e) => { setAddress(e.target.value); setNotSite(false); }} /><button type="submit" className="btn" disabled={!address.trim()}><Plus size={15} /> Add</button></form>
                {notSite ? <p className="s-warn">This doesn’t look like an address.</p> : <p className="s-note">It goes into {into}.</p>}
                {sites.map((x) => <div className="s-in" key={x.url}><Globe size={17} aria-hidden="true" /><b title={x.url}>{x.label}</b><span>{x.url.replace(/^https?:\/\/(www\.)?/, "")}</span><button type="button" className="icon-btn" aria-label={`Remove ${x.label}`} onClick={() => setMenu(takeOut(menu, [{ type: "url", url: x.url }]))}><X size={15} /></button></div>)}
              </div>}
              {kind === "servers" && <div className="s-list">
                <button type="button" className="btn" onClick={addDirs}><FolderPlus size={16} /> {dirs.length ? "Add another folder…" : "Choose folders…"}</button>
                <p className={dirErr ? "s-warn" : "s-note"}>{dirErr ?? `Choose every folder that has .rdp files of yours. Each one becomes a folder ${to ? `in ${into}` : "on the ring"}, with everything in it.`}</p>
                {dirs.map((d) => <div className="s-in" key={d.dir}><Folder size={17} aria-hidden="true" /><b title={d.dir}>{d.dir}</b><span>{d.files.length ? `${d.files.length} found` : "no .rdp files"}</span><button type="button" className="icon-btn" aria-label={`Leave out ${d.dir}`} onClick={() => hist.set((x) => ({ menu: takeOutServers(x.menu, d), dirs: x.dirs.filter((y) => y.dir !== d.dir) }))}><X size={15} /></button></div>)}
              </div>}
            </div>
            <Folders menu={menu} set={setMenu} steps={hist} at={to} setAt={setAt} show={(n) => withPictures([n], images)[0]} />
          </div>
          {ghost}
        </>}
        {step === 2 && <div className="s-scroll">
          <h1 ref={head} tabIndex={-1}>How do you want to open it?</h1>
          <p>Tick as many as you like. They all work side by side.</p>
          <div className="s-ways">
            <div className="s-way"><Tick wide on={ways.keyboard} set={(keyboard) => way({ keyboard })}><span><b>Keyboard shortcut</b><em>{rec ? "Press the new keys… (Esc to cancel)" : ways.shortcut.split("+").map((k, i) => <kbd key={i}>{k}</kbd>)}</em></span></Tick><button type="button" className="btn" onClick={() => setRec(!rec)}>{rec ? "Cancel" : "Change"}</button></div>
            {typing && <p className="s-warn">This key would stop working for typing in every program. Add Ctrl, Alt or the Windows key.</p>}
            {ways.keyboard && clash(ways.shortcut) && <p className="s-warn">{clash(ways.shortcut)}</p>}
            <div className="s-way"><Tick wide on={ways.wheel} set={(wheel) => way({ wheel })}><span><b>Mouse wheel button</b><em>Press the wheel. It then no longer closes browser tabs.</em></span></Tick></div>
            <div className="s-way"><Tick wide on={ways.side} set={(side) => way({ side })}><span><b>Side button on the mouse</b><em>For a mouse with a back or forward button.</em></span></Tick>
              {ways.side && <span className="seg" role="radiogroup" aria-label="Which side button">{(["back", "forward"] as const).map((b) => <button type="button" key={b} role="radio" aria-checked={ways.sideButton === b} className={"seg-btn" + (ways.sideButton === b ? " on" : "")} onClick={() => way({ sideButton: b })}>{b === "back" ? "Back" : "Forward"}</button>)}</span>}</div>
          </div>
          <h2>Two ways to choose</h2>
          <p className="s-how"><b>Click:</b> open the ring, then click an item.<br /><b>Flick:</b> keep the shortcut or button pressed, move to an item, let go.</p>
          <label className="check"><input type="checkbox" checked={!!startup} disabled={startup === null} onChange={flipStartup} /> Start {NAME} when I sign in to Windows</label>
        </div>}
      </main>
      <aside>
        <div className="s-ring"><LivePreview look="quiet" cfg={cfg} onRun={setTried} onShrunk={() => {}} /></div>
        <p role="status">{caption}</p>
      </aside>
      <footer>
        <button type="button" className="s-skip" disabled={busy} onClick={skip}>Skip and start with a simple menu</button>
        {problem && <span className="s-warn" role="alert">{problem}</span>}
        {step > 1 && <button type="button" className="btn" disabled={busy} onClick={() => { setRec(false); setStep(step - 1); }}>Back</button>}
        {step < 2 ? <button type="button" className="btn primary" onClick={() => setStep(2)}>Next</button> : <button type="button" className="btn primary" disabled={!ready || busy} onClick={() => void finish()}>{busy ? "Saving…" : "Finish"}</button>}
      </footer>
    </div>
  );
}
