import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Save, Undo2, X } from "lucide-react";
import { bridge } from "../lib/bridge";
import { parseConfig, resolveTheme, triggersOf, triggerSummary, type Config, type NodeT } from "../lib/types";
import { duplicateTrigger, takesOverTyping, unfinished } from "../lib/checks";
import { MenuEditor } from "./MenuEditor";
import { UpdateBanner, useUpdate } from "./Updates";
import { AdvancedTab, AppearanceTab, BehaviorTab, TriggerTab } from "./Tabs";

type Tab = "menu" | "trigger" | "appearance" | "behavior" | "advanced";
const TABS: { id: Tab; label: string }[] = [
  { id: "menu", label: "Menu" },
  { id: "trigger", label: "Trigger" },
  { id: "appearance", label: "Appearance" },
  { id: "behavior", label: "Behaviour" },
  { id: "advanced", label: "Advanced" },
];

const ser = (c: Config) => JSON.stringify(c, null, 2);

export function SettingsApp() {
  const [cfg, setCfgNow] = useState<Config | null>(null);
  // every edit can be undone until the window closes or another version is loaded; quick typing counts as one edit
  const [past, setPast] = useState<Config[]>([]);
  const lastEdit = useRef(0);
  const setCfg = (next: Config) => {
    const now = Date.now();
    if (cfg && now - lastEdit.current > 600) setPast((p) => [...p.slice(-49), cfg]);
    lastEdit.current = now;
    setCfgNow(next);
  };
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    lastEdit.current = 0;
    setPast(past.slice(0, -1));
    setCfgNow(prev);
  };
  const [saved, setSaved] = useState("");
  const [tab, setTab] = useState<Tab>("menu");
  const [info, setInfo] = useState({ configDir: "", rawText: "", loadError: null as string | null, firstRun: false });
  const [outside, setOutside] = useState(false);
  const [welcome, setWelcome] = useState(true);
  const update = useUpdate();
  const [status, setStatus] = useState<{ kind: "ok" | "warn" | "err"; msg: string } | null>(null);

  const load = useCallback(async () => {
    setOutside(false);
    const p = await bridge.getConfig();
    const r = parseConfig(p.raw);
    setInfo({ configDir: p.configDir, rawText: p.raw, loadError: p.error ?? (r.ok ? null : r.error), firstRun: p.firstRun });
    setPast([]);
    lastEdit.current = 0;
    if (r.ok) { setCfgNow(r.config); setSaved(ser(r.config)); } else { setCfgNow(null); setTab("advanced"); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const dirty = cfg ? ser(cfg) !== saved : false;

  // The command line (or another window) may save while this one is open: follow along, but never drop unsaved edits.
  const live = useRef({ dirty, mine: "" });
  live.current = { dirty, mine: cfg ? ser(cfg) : "" };
  useEffect(() => {
    const off = bridge.on("config:changed", async () => {
      const r = parseConfig((await bridge.getConfig()).raw);
      if (r.ok && ser(r.config) === live.current.mine) return; // our own save
      if (live.current.dirty) setOutside(true); else load();
    });
    return () => { off.then((f) => f()); };
  }, [load]);
  const theme = useMemo(() => (cfg ? resolveTheme(cfg) : null), [cfg]);
  useEffect(() => { document.documentElement.dataset.theme = theme?.mode ?? "dark"; }, [theme?.mode]);

  const save = useCallback(async () => {
    if (!cfg) return;
    const json = ser(cfg);
    const v = parseConfig(json);
    if (!v.ok) return setStatus({ kind: "err", msg: v.error });
    const triggers = triggersOf(cfg);
    if (duplicateTrigger(triggers)) { setTab("trigger"); return setStatus({ kind: "err", msg: "Not saved: two triggers are the same." }); }
    const typed = triggers.find((t) => t.type === "keyboard" && takesOverTyping(t.shortcut));
    if (typed?.type === "keyboard" && !confirm(`“${typed.shortcut}” would stop working for typing in every program while the app runs. Save it anyway?`)) return setTab("trigger");
    try {
      await bridge.saveConfig(json);
      setSaved(json);
      setOutside(false);
      const todo = unfinished(cfg.menu).map((n) => n.label ?? n.id);
      setStatus(todo.length === 0 ? { kind: "ok", msg: "Saved — the menu is live." }
        : { kind: "warn", msg: `Saved. Not finished yet: ${todo.slice(0, 3).join(", ")}${todo.length > 3 ? ` and ${todo.length - 3} more` : ""}.` });
    } catch (e) {
      setStatus({ kind: "err", msg: String(e) });
    }
  }, [cfg]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey) return;
      if (e.key === "s") { e.preventDefault(); save(); }
      // inside a text field Ctrl+Z keeps its usual meaning
      else if (e.key === "z" && !(e.target as HTMLElement).closest?.("input:not([type=checkbox]):not([type=range]), textarea")) { e.preventDefault(); undo(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
  useEffect(() => { if (!status) return; const t = setTimeout(() => setStatus(null), status.kind === "ok" ? 3000 : 9000); return () => clearTimeout(t); }, [status]);

  const setMenu = (menu: NodeT[]) => cfg && setCfg({ ...cfg, menu });

  return (
    <div className="settings">
      <header className="top">
        <h1>productivity<span>.larp</span></h1>
        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={"tab" + (tab === t.id ? " on" : "")} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </nav>
        <span className="spacer" />
        {status && <span className={"status " + status.kind} role="status">{status.msg}</span>}
        {dirty && <span className="dot" title="Unsaved changes" />}
        <button className="btn" disabled={past.length === 0} title="Undo the last change (Ctrl+Z)" onClick={undo}><Undo2 size={14} /> Undo</button>
        <button className="btn" disabled={!dirty} title="Drop all unsaved changes" onClick={load}><RotateCcw size={14} /> Revert</button>
        <button className="btn primary" disabled={!dirty || !cfg} onClick={save}><Save size={14} /> Save</button>
      </header>

      <UpdateBanner state={update} dirty={dirty} />
      {info.firstRun && welcome && cfg && (
        <div className="banner info row between">
          <span>Welcome! Try it now: use <b>{triggerSummary(cfg)}</b> anywhere, then rest the pointer on a slice. Make the menu your own below and press <b>Save</b>.</span>
          <button type="button" className="icon-btn" aria-label="Close" title="Close" onClick={() => setWelcome(false)}><X size={15} /></button>
        </div>
      )}
      {outside && <div className="banner err">The configuration was changed outside this window, for example with the <code>larp</code> command. <b>Revert</b> loads that version; <b>Save</b> replaces it with yours.</div>}
      {info.loadError && cfg && <div className="banner err">Config problem: {info.loadError}</div>}

      <main className="content">
        {cfg && tab === "menu" && theme && <MenuEditor cfg={cfg} theme={theme} setMenu={setMenu} />}
        {cfg && tab === "trigger" && <TriggerTab cfg={cfg} setCfg={setCfg} />}
        {cfg && tab === "appearance" && <AppearanceTab cfg={cfg} setCfg={setCfg} />}
        {cfg && tab === "behavior" && <BehaviorTab cfg={cfg} setCfg={setCfg} update={update} />}
        {tab === "advanced" && (cfg
          ? <AdvancedTab cfg={cfg} setCfg={setCfg} configDir={info.configDir} loadError={info.loadError} rawText={info.rawText} />
          : <div className="advanced">
              <div className="banner err">Your config could not be loaded: {info.loadError}</div>
              <p className="muted">The app is running on the built-in defaults. Fix the JSON below and apply it.</p>
              <BrokenEditor raw={info.rawText} onFixed={(c) => { setCfg(c); setTab("menu"); }} />
            </div>)}
      </main>
    </div>
  );
}

function BrokenEditor({ raw, onFixed }: { raw: string; onFixed: (c: Config) => void }) {
  const [text, setText] = useState(raw);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      {err && <div className="banner err">{err}</div>}
      <textarea className="json" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} />
      <div className="row"><button className="btn primary" onClick={() => { const r = parseConfig(text); r.ok ? onFixed(r.config) : setErr(r.error); }}>Apply JSON</button></div>
    </>
  );
}
