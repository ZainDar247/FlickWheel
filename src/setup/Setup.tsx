/** The first thing a new user sees: three steps to a ring of their own. Whoever already has a menu never gets here. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Globe, Search, X } from "lucide-react";
import { NAME } from "../lib/brand";
import { bridge, type InstalledApp, type RdpFile } from "../lib/bridge";
import { findApps } from "../lib/apps";
import { takesOverTyping } from "../lib/checks";
import { packTriggers, triggerSummary, type Config } from "../lib/types";
import { LivePreview } from "../looks/LookRing";
import { AppIcon, appIcon } from "../settings/AppPicker";
import { keyName } from "../settings/Tabs";
import { iconByName } from "../ui/Glyph";
import { buildMenu, PLACES, ROOMY, siteOf, suggest, triggersFor, type Ways } from "./plan";
import "./setup.css";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

function Tick({ on, set, children, wide }: { on: boolean; set: (on: boolean) => void; children: ReactNode; wide?: boolean }) {
  return <button type="button" role="checkbox" aria-checked={on} className={"s-tile" + (wide ? " wide" : "")} onClick={() => set(!on)}>{children}<i className="s-box" aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</i></button>;
}

export function Setup({ start, done, skip }: { start: Config; done: () => void; skip: () => void }) {
  const [step, setStep] = useState(1), [far, setFar] = useState(1), head = useRef<HTMLHeadingElement>(null);
  const [light] = useState(() => matchMedia("(prefers-color-scheme: light)").matches);

  // ---------------- 1: apps
  const [apps, setApps] = useState<InstalledApp[] | null>(null), [err, setErr] = useState<string | null>(null), [q, setQ] = useState("");
  const [picked, setPicked] = useState<InstalledApp[]>([]), [images, setImages] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    Promise.all([bridge.installedApps(), bridge.defaultApps().catch(() => [])])
      .then(([all, own]) => { if (!live) return; const s = suggest(all, own); setApps(s.apps); setPicked(s.apps.slice(0, s.ticked)); })
      .catch((e) => { if (live) { setApps([]); setErr((e as Error).message); } });
    return () => { live = false; };
  }, []);
  useEffect(() => { for (const a of picked) if (!(a.path in images)) void appIcon(a.path).then((u) => { if (u) setImages((m) => (m[a.path] ? m : { ...m, [a.path]: u })); }); }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => findApps(apps ?? [], q), [apps, q]);
  const pick = (a: InstalledApp) => setPicked((p) => (p.some((x) => x.path === a.path) ? p.filter((x) => x.path !== a.path) : [...p, a]));

  // ---------------- 2: everything else
  const [places, setPlaces] = useState<string[]>(["documents", "downloads"]), [lines, setLines] = useState<string[]>([""]), [left, setLeft] = useState<Set<number>>(new Set());
  const [rdp, setRdp] = useState<{ dir: string; files: RdpFile[] } | null>(null), [rdpErr, setRdpErr] = useState<string | null>(null);
  const line = (i: number, text: string) => setLines((l) => { const n = l.map((x, j) => (j === i ? text : x)); return n.at(-1)!.trim() ? [...n, ""] : n; });

  // ---------------- 3: opening it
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

  /** The menu so far; `far`: what is ticked on a page that wasn't seen yet doesn't count. */
  const make = (pictures: Record<string, string>) => buildMenu({
    apps: picked.map((a) => ({ ...a, image: pictures[a.path] })), places: PLACES.filter((p) => far > 1 && places.includes(p.id)),
    sites: lines.flatMap((l) => siteOf(l) ?? []), servers: rdp?.files ?? [],
  });
  const menu = useMemo(() => make(images), [picked, images, places, lines, rdp, far]); // eslint-disable-line react-hooks/exhaustive-deps
  const triggers = useMemo(() => triggersFor(ways), [ways]), typing = ways.keyboard && takesOverTyping(ways.shortcut);
  const cfg = useMemo<Config>(() => ({
    ...start, menu, trigger: triggers.length ? packTriggers(triggers) : start.trigger,
    behavior: { ...start.behavior, activation: "click" }, theme: { ...start.theme, look: "quiet", mode: light ? "light" : "dark" },
  }), [start, menu, triggers, light]);
  const ready = triggers.length > 0 && !typing;

  useEffect(() => { const d = document.documentElement.dataset; d.theme = light ? "light" : "dark"; d.settingsLook = "quiet"; }, [light]);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus(); }, [step]);

  // on the last step the real shortcut opens the real ring with this menu; choosing something only says what it would open
  const [practising, setPractising] = useState(false), [problem, setProblem] = useState<string | null>(null), json = JSON.stringify(cfg);
  useEffect(() => {
    if (step !== 3 || !ready || rec) return;
    const t = setTimeout(() => bridge.practice(menu.length ? json : JSON.stringify({ ...cfg, menu: start.menu })).then(() => { setPractising(true); setProblem(null); }).catch((e) => { setPractising(false); setProblem((e as Error).message); }), 200);
    return () => clearTimeout(t);
  }, [step, json, ready, rec]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === 3) return () => { setPractising(false); void bridge.endPractice().catch(() => {}); }; }, [step]);
  useEffect(() => { const off = bridge.on<{ label: string }>("practice:chosen", (p) => setTried(p.label)); return () => { off.then((f) => f()); }; }, []);
  useEffect(() => { if (!tried) return; const t = setTimeout(() => setTried(null), 4000); return () => clearTimeout(t); }, [tried]);

  const [busy, setBusy] = useState(false);
  const finish = async () => {
    setBusy(true);
    try {
      // the icons shown so far are only pictures: now each gets a file next to the menu
      const kept: Record<string, string> = {};
      for (const a of picked) if (images[a.path]) { const at = await bridge.keepAppIcon(a).catch(() => null); if (at) kept[a.path] = at; }
      const final = make(kept);
      await bridge.saveConfig(JSON.stringify({ ...cfg, menu: final.length ? final : start.menu }, null, 2));
      done();
    } catch (e) { setProblem((e as Error).message); setBusy(false); }
  };
  const flipStartup = () => { const on = !startup; setStartup(on); bridge.setAutostart(on).then(setStartup).catch((e) => { setStartup(!on); setProblem((e as Error).message); }); };

  const items = menu.length, hidden = picked.length > 0 && menu.some((n) => n.label === "More apps");
  const caption = step === 1 ? (picked.length ? `Your ring so far: ${count(picked.length, "app")}${hidden ? `, some in a folder so that ${ROOMY} fit well` : ""}` : "Nothing chosen yet")
    : step === 2 ? (items ? "What belongs together gets a folder on the ring, so it stays easy to hit." : "Nothing chosen yet")
    : !ready ? "Tick at least one way to open it." : tried ? <>That would open <b>{tried}</b>.</> : practising ? <><b>Try it now.</b> Use {triggerSummary(cfg)}. Nothing really opens while you practise.</> : "One moment…";

  return (
    <div className="setup">
      <header><span>Welcome to {NAME}</span><span>Step {step} of 3</span></header>
      <main>
        {step === 1 && <>
          <h1 ref={head} tabIndex={-1}>Which apps do you use most?</h1>
          <p>{picked.length || !apps ? "Your browser, your mail and a few common apps are already ticked. Change whatever you like." : "Tick the ones you want on your ring."}</p>
          <label className="s-in"><Search size={17} aria-hidden="true" /><input value={q} spellCheck={false} placeholder={apps?.length ? `Search all ${apps.length} apps on this PC` : "Search your apps"} aria-label="Search your apps" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && q.trim() && shown[0]) { pick(shown[0]); setQ(""); } }} /></label>
          <div className="s-apps" role="group" aria-label="Apps">
            {shown.map((a) => <Tick key={a.path} on={picked.some((p) => p.path === a.path)} set={() => pick(a)}><AppIcon app={a} /><span title={a.name}>{a.name}</span></Tick>)}
            {!apps && <p>Looking for your apps…</p>}
            {err && <p className="s-warn">{err} You can add apps later in Settings.</p>}
            {apps && !err && !shown.length && <p>No app is called “{q}”.</p>}
          </div>
        </>}
        {step === 2 && <div className="s-scroll">
          <h1 ref={head} tabIndex={-1}>Anything else you open often?</h1>
          <p>All of this is optional.</p>
          <h2>Folders</h2>
          <div className="s-grid">{PLACES.map((p) => { const I = iconByName(p.icon)!; return <Tick key={p.id} on={places.includes(p.id)} set={(on) => setPlaces((l) => (on ? [...l, p.id] : l.filter((x) => x !== p.id)))}><I size={22} strokeWidth={1.7} /><span>{p.label}</span></Tick>; })}</div>
          <h2>Websites</h2>
          <div className="s-rows">{lines.map((l, i) => (
            <div key={i}>
              <div className="s-in"><Globe size={17} aria-hidden="true" /><input value={l} spellCheck={false} aria-label={`Website ${i + 1}`} placeholder="Type or paste an address, such as github.com" onChange={(e) => line(i, e.target.value)} onBlur={() => setLeft((s) => new Set(s).add(i))} />
                {l && <button type="button" className="icon-btn" aria-label={`Remove ${l}`} onClick={() => setLines((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [""]))}><X size={15} /></button>}</div>
              {l.trim() && left.has(i) && !siteOf(l) && <p className="s-warn">This doesn’t look like an address, so it is left out.</p>}
            </div>))}</div>
          <h2>Remote desktops</h2>
          <div className="s-row"><div className="s-in s-fixed">{rdp ? <><b title={rdp.dir}>{rdp.dir}</b><span>{rdp.files.length ? `${count(rdp.files.length, "remote desktop")} found` : "no .rdp files in there"}</span><button type="button" className="icon-btn" aria-label="Leave them out" onClick={() => setRdp(null)}><X size={15} /></button></> : <span>No folder chosen</span>}</div>
            <button type="button" className="btn" onClick={() => { setRdpErr(null); bridge.pickRdpFolder().then((f) => { if (f) setRdp(f); }).catch((e) => setRdpErr((e as Error).message)); }}>Choose folder…</button></div>
          <p className={rdpErr ? "s-warn" : "s-note"}>{rdpErr ?? "Choose the folder with your .rdp files, and every one becomes an item."}</p>
        </div>}
        {step === 3 && <div className="s-scroll">
          <h1 ref={head} tabIndex={-1}>How do you want to open it?</h1>
          <p>Tick as many as you like. They all work side by side.</p>
          <div className="s-ways">
            <div className="s-way"><Tick wide on={ways.keyboard} set={(keyboard) => way({ keyboard })}><span><b>Keyboard shortcut</b><em>{rec ? "Press the new keys… (Esc to cancel)" : ways.shortcut.split("+").map((k, i) => <kbd key={i}>{k}</kbd>)}</em></span></Tick><button type="button" className="btn" onClick={() => setRec(!rec)}>{rec ? "Cancel" : "Change"}</button></div>
            {typing && <p className="s-warn">This key would stop working for typing in every program. Add Ctrl, Alt or the Windows key.</p>}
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
        {step < 3 ? <button type="button" className="btn primary" onClick={() => { setStep(step + 1); setFar(Math.max(far, step + 1)); }}>Next</button> : <button type="button" className="btn primary" disabled={!ready || busy} onClick={() => void finish()}>{busy ? "Saving…" : "Finish"}</button>}
      </footer>
    </div>
  );
}
