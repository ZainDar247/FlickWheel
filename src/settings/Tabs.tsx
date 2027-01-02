import { NAME } from "../lib/brand";
import { useEffect, useState } from "react";
import { HowTo } from "../howto/HowTo";
import { UpdateSettings } from "./Updates";
import type { UpdateState } from "../lib/bridge";
import { bridge } from "../lib/bridge";
import { DEFAULT_BEHAVIOR, parseConfig, resolveBehavior, resolveTheme, triggersOf, packTriggers, type Config, type MouseButton, type ThemeConfig, type Trigger } from "../lib/types";
import { getLook, LOOKS, type LookId } from "../lib/looks";
import { LivePreview, Thumb } from "../looks/LookRing";
import { clash, duplicateTrigger, takesOverTyping } from "../lib/checks";
import type { Value } from "../looks/options";
import { Customize } from "./Customize";
import { Field, Slider } from "./widgets";
import starterConfig from "../../config.starter.json?raw";

type P = { cfg: Config; setCfg: (c: Config) => void };

// ---------------- Trigger ----------------
export function keyName(e: KeyboardEvent): string | null {
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return null;
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3);
  if (/^Digit\d$/.test(e.code)) return e.code.slice(5);
  return e.code || e.key;
}

function TriggerCard({ t, onChange, onRemove, canRemove }: { t: Trigger; onChange: (t: Trigger) => void; onRemove: () => void; canRemove: boolean }) {
  const [rec, setRec] = useState(false);
  useEffect(() => {
    if (!rec) return;
    const h = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return setRec(false);
      const k = keyName(e);
      if (!k) return;
      const parts = [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt", e.metaKey && "Super"].filter(Boolean) as string[];
      if (t.type === "keyboard") onChange({ ...t, shortcut: [...parts, k].join("+") });
      setRec(false);
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  });
  const hold = t.mode === "hold";
  return (
    <section className="pane trigger-card">
      <div className="row between">
        <h4>{t.type === "keyboard" ? "Keyboard shortcut" : "Mouse button"}</h4>
        {canRemove && <button type="button" className="btn" onClick={onRemove}>Remove</button>}
      </div>
      {t.type === "keyboard" ? (
        <Field label="Shortcut" hint="Press Record, then the key combination. While the app runs, other programs no longer receive this shortcut, so pick one you don’t use elsewhere (Ctrl+Shift+Z is “Redo” in many apps).">
          <span className="row">
            <input value={rec ? "Press the keys… (Esc to cancel)" : t.shortcut} onChange={(e) => onChange({ ...t, shortcut: e.target.value })} spellCheck={false} />
            <button type="button" className={"btn" + (rec ? " primary" : "")} onClick={() => setRec(!rec)}>{rec ? "Cancel" : "Record"}</button>
          </span>
          {takesOverTyping(t.shortcut) && <span className="field-hint warn">This key would stop working for typing in every program. Add Ctrl, Alt or the Windows key.</span>}
          {clash(t.shortcut) && <span className="field-hint warn">{clash(t.shortcut)}</span>}
        </Field>
      ) : (
        <Field label="Button" hint={t.button === "left" || t.button === "right" ? "⚠ This click would open the menu instead of working in other programs, which makes the PC very hard to use. Choose the middle or a side button." : "While the app runs, other programs no longer receive this click."}>
          <select value={t.button} onChange={(e) => onChange({ ...t, button: e.target.value as MouseButton })}>
            <option value="middle">Middle (wheel click)</option>
            <option value="back">Side button — back</option>
            <option value="forward">Side button — forward</option>
            <option value="right">Right</option>
            <option value="left">Left</option>
          </select>
        </Field>
      )}
      <Field label="Behaviour">
        <select value={t.mode ?? "press"} onChange={(e) => onChange({ ...t, mode: e.target.value as "press" | "hold" })}>
          <option value="press">Press — open immediately (press again to close)</option>
          <option value="hold">Hold — open after holding for a moment</option>
        </select>
      </Field>
      {hold && <Field label="Hold time"><Slider value={t.holdMs ?? 350} min={100} max={1500} step={50} unit=" ms" onChange={(holdMs) => onChange({ ...t, holdMs })} /></Field>}
    </section>
  );
}

export function TriggerTab({ cfg, setCfg }: P) {
  const list = triggersOf(cfg);
  const save = (next: Trigger[]) => setCfg({ ...cfg, trigger: packTriggers(next) });
  const hasKb = list.some((t) => t.type === "keyboard");
  const hasMouse = list.some((t) => t.type === "mouse");
  return (
    <div className="form wide">
      <p className="muted head">Any of these opens the ring. A keyboard shortcut and a mouse button can work side by side. <HowTo id="shortcut" /></p>
      {list.map((t, i) => (
        <TriggerCard key={i} t={t} canRemove={list.length > 1}
          onChange={(nt) => save(list.map((x, j) => (j === i ? nt : x)))}
          onRemove={() => save(list.filter((_, j) => j !== i))} />
      ))}
      {duplicateTrigger(list) && <p className="field-hint warn">Two triggers are the same. Change or remove one of them.</p>}
      <span className="row">
        <button type="button" className="btn" onClick={() => save([...list, { type: "keyboard", shortcut: hasKb ? "Ctrl+Alt+Z" : "Ctrl+Shift+Z", mode: "press" }])}>+ Keyboard shortcut</button>
        <button type="button" className="btn" onClick={() => save([...list, { type: "mouse", button: hasMouse ? "forward" : "middle", mode: "press" }])}>+ Mouse button</button>
      </span>
      <p className="muted small">Triggers change when you press <b>Save</b>.</p>
    </div>
  );
}

// ---------------- Appearance ----------------
/** One card per look, each showing the user's own menu drawn that way. */
function LookPicker({ cfg, set }: { cfg: Config; set: (look: LookId) => void }) {
  const now = resolveTheme(cfg).look;
  return (
    <div className="look-grid" role="radiogroup" aria-label="Look of the ring">
      {LOOKS.map((l) => (
        <button type="button" key={l.id} role="radio" aria-checked={now === l.id} title={l.hint} className={"look-card" + (now === l.id ? " on" : "")} onClick={() => set(l.id)}>
          <span className="look-pic"><Thumb look={l.id} cfg={cfg} /></span>
          <b>{l.label}</b>
        </button>
      ))}
    </div>
  );
}

/** The design of this window: like the ring, or one of its own. */
function SettingsPicker({ cfg, set }: { cfg: Config; set: (look: LookId | undefined) => void }) {
  const own = cfg.theme?.settingsLook ? getLook(cfg.theme.settingsLook).id : undefined, mode = resolveTheme(cfg).settingsMode;
  const option = (id: LookId | undefined, label: string) => (
    <button type="button" key={id ?? "same"} role="radio" aria-checked={own === id} className={"skin" + (own === id ? " on" : "")} onClick={() => set(id)}>
      <span className="swatches" data-skin={id ?? resolveTheme(cfg).look} data-mode={mode} aria-hidden="true"><i /><i /><i /></span>{label}
    </button>
  );
  return <div className="skins" role="radiogroup" aria-label="Design of the Settings window">{option(undefined, "Same as the ring")}{LOOKS.map((l) => option(l.id, l.label))}</div>;
}

export function AppearanceTab({ cfg, setCfg }: P) {
  const th = resolveTheme(cfg), look = getLook(th.look);
  const set = (p: Partial<ThemeConfig>) => setCfg({ ...cfg, theme: { ...cfg.theme, ...p } });
  const customize = (own: Record<string, Value> | undefined) => {
    const { [look.id]: _, ...others } = cfg.theme?.custom ?? {}, custom = own ? { ...others, [look.id]: own } : others;
    const theme = { ...cfg.theme, custom };
    if (!Object.keys(custom).length) delete (theme as Partial<ThemeConfig>).custom;
    if (theme.accent && look.accent) delete theme.accent; // from earlier versions: from now on each look has its own
    setCfg({ ...cfg, theme });
  };
  const [tried, setTried] = useState<string | null>(null);
  useEffect(() => { if (!tried) return; const t = setTimeout(() => setTried(null), 1800); return () => clearTimeout(t); }, [tried]);
  const [shrunk, setShrunk] = useState(false);
  return (
    <div className="appearance">
      <aside>
        <div className="head"><h4>Ring</h4><HowTo id="looks" /></div>
        <LookPicker cfg={cfg} set={(id) => set({ look: id })} />
        <div className="head"><h4>Settings window</h4><HowTo id="settings-look" /></div>
        <SettingsPicker cfg={cfg} set={(id) => set({ settingsLook: id })} />
      </aside>
      <div className="form">
        <p className="muted look-hint"><b>{look.label}.</b> {look.hint}.</p>
        <Field group label="Light or dark">
          <span className="seg">
            <button type="button" className={"seg-btn" + (th.settingsMode === "light" ? " on" : "")} aria-pressed={th.settingsMode === "light"} onClick={() => set({ mode: "light" })}>Light</button>
            <button type="button" className={"seg-btn" + (th.settingsMode === "dark" ? " on" : "")} aria-pressed={th.settingsMode === "dark"} onClick={() => set({ mode: "dark" })}>Dark</button>
          </span>
        </Field>
        <Field label="Overall size" hint={shrunk ? "Too large for the preview, which shows it smaller. On the screen it has its full size." : "Scales the whole ring, text included."}>
          <Slider value={Math.round(th.scale * 100)} min={40} max={150} unit="%" onChange={(v) => set({ scale: v / 100 })} />
        </Field>
        <label className="check"><input type="checkbox" checked={th.animation} onChange={(e) => set({ animation: e.target.checked })} /> Animations</label>
        <div className="head"><h4>Customize {look.label}</h4><HowTo id="customize" /></div>
        <Customize key={look.id} cfg={cfg} look={look.id} mode={th.mode} onChange={customize} />
      </div>
      <section className="pane preview sticky">
        <LivePreview key={look.id} look={look.id} cfg={cfg} onRun={setTried} onShrunk={setShrunk} />
        <p className="muted small" role="status">{tried ? <>That would open <b>{tried}</b>.</> : `Try it: ${resolveBehavior(cfg).activation === "click" ? "click" : "rest on, or click,"} an item. Nothing is opened.`}</p>
      </section>
    </div>
  );
}

// ---------------- Behaviour ----------------
/** Not part of config.json: registers/unregisters the app with Windows right away (no Save needed). */
function StartupToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { bridge.getAutostart().then(setOn).catch((e) => setErr(String(e))); }, []);
  return (
    <>
      <label className="check">
        <input type="checkbox" disabled={on === null} checked={!!on}
          onChange={(e) => { setErr(null); bridge.setAutostart(e.target.checked).then(setOn).catch((x) => setErr(String(x))); }} />
        Start {NAME} when I sign in to Windows
      </label>
      <p className="muted small">It starts silently in the tray and keeps running in the background, so your shortcut works straight away. This applies immediately — no Save needed.</p>
      {err && <div className="banner err">{err}</div>}
    </>
  );
}

export function BehaviorTab({ cfg, setCfg, update }: P & { update: UpdateState | null }) {
  const b = resolveBehavior(cfg);
  const set = (p: Partial<typeof b>) => setCfg({ ...cfg, behavior: { ...cfg.behavior, ...p } });
  return (
    <div className="groups">
      <section className="pane"><h4>Choosing an item</h4>
      <Field group help="behaviour" label="A slice is activated by" hint={b.activation === "click" ? "Hovering only highlights a slice; nothing happens until you click it (or press Enter)." : "Resting the pointer on a slice fires it after the hover time below. Clicking fires it immediately."}>
        <span className="seg">
          <button type="button" className={"seg-btn" + (b.activation === "hover" ? " on" : "")} onClick={() => set({ activation: "hover" })}>Mouse hover</button>
          <button type="button" className={"seg-btn" + (b.activation === "click" ? " on" : "")} onClick={() => set({ activation: "click" })}>Mouse click</button>
        </span>
      </Field>
      {b.activation === "hover" && (
        <Field label="Hover time before a slice fires" hint="The pointer must rest on a slice this long; folders open a little sooner. 0 = instant (careful: any movement can trigger actions).">
          <Slider value={b.dwellMs} min={0} max={1000} step={10} unit=" ms" onChange={(dwellMs) => set({ dwellMs })} />
        </Field>
      )}
      </section>
      <section className="pane"><h4>Opening a folder</h4>
      <label className="check">
        <input type="checkbox" checked={b.warpCursor} disabled={b.moveRing} onChange={(e) => set({ warpCursor: e.target.checked })} />
        Move the cursor back to the centre when a folder opens (recommended)
      </label>
      <label className="check">
        <input type="checkbox" checked={b.moveRing} onChange={(e) => set({ moveRing: e.target.checked })} />
        Move the ring to the cursor when a folder opens
      </label>
      <p className="muted small">{b.moveRing ? "The ring follows your cursor, so the cursor stays where it is." : "Off: the ring stays where it opened."}</p>
      <p className="muted small">Defaults: {DEFAULT_BEHAVIOR.dwellMs} ms, cursor back to the centre, ring stays in place.</p>
      </section>
      <section className="pane"><div className="head"><h4>In the background</h4><HowTo id="startup-updates" /></div>
      <StartupToggle />
      <label className="check">
        <input type="checkbox" checked={b.saveMemory} onChange={(e) => set({ saveMemory: e.target.checked })} />
        Save memory when I don't use the ring
      </label>
      <p className="muted small">{b.saveMemory ? "After 10 minutes without use, the app shrinks from about 70 MB to 20 MB. The next opening then takes about half a second." : "Off: the ring always opens instantly."}</p>
      </section>
      <section className="pane">
      <div className="head"><h4>Remote desktops</h4></div>
      <label className="check">
        <input type="checkbox" checked={b.serverLights} onChange={(e) => set({ serverLights: e.target.checked })} />
        Show whether the server answers
      </label>
      <p className="lights muted small"><i data-is="green" /> answers <i data-is="yellow" /> some packets get lost <i data-is="red" /> no answer <i data-is="grey" /> still checking</p>
      <p className="muted small">Only servers you can see in the open ring are checked: one connection and four pings, then not again for 5 minutes (1 minute if it didn’t answer well). Nobody is signed in. Leave it off on a network where such checks aren’t welcome.</p>
      </section>
      <section className="pane"><UpdateSettings state={update} on={b.checkForUpdates} setOn={(checkForUpdates) => set({ checkForUpdates })} />
      </section>
      <section className="pane keys-help"><div className="head"><h4>Keyboard (in the open menu)</h4><HowTo id="first-steps" /></div>
      <ul className="muted">
        <li><kbd>←</kbd> <kbd>↑</kbd> / <kbd>→</kbd> <kbd>↓</kbd> or <kbd>Tab</kbd> — move around the ring</li>
        <li><kbd>Enter</kbd> / <kbd>Space</kbd> — select · <kbd>Backspace</kbd> — back · <kbd>Esc</kbd> — close</li>
        <li>Click in the centre circle — close</li>
      </ul>
      </section>
    </div>
  );
}

// ---------------- Advanced ----------------
export function AdvancedTab({ cfg, setCfg, configDir, loadError, rawText }: P & { configDir: string; loadError: string | null; rawText: string }) {
  const [text, setText] = useState(rawText || JSON.stringify(cfg, null, 2));
  const [err, setErr] = useState<string | null>(loadError);
  useEffect(() => { setText(JSON.stringify(cfg, null, 2)); }, [cfg]);
  const apply = (raw: string) => {
    const r = parseConfig(raw);
    if (r.ok) { setCfg(r.config); setErr(null); } else setErr(r.error);
  };
  return (
    <div className="advanced">
      <div className="row wrap">
        <button type="button" className="btn" onClick={() => bridge.openConfigDir()}>Open config folder</button>
        <button type="button" className="btn" onClick={() => { if (confirm("Replace your whole menu and all settings with the starter menu?")) apply(starterConfig); }}>Reset to starter menu</button>
        <span className="muted small">{configDir}</span>
      </div>
      <p className="muted small">Secrets belong in <code>.env</code> in that folder (see <code>.env.example</code>) — reference them as <code>{"${NAME}"}</code>. Never paste passwords into this JSON.</p>
      {err && <div className="banner err">{err}</div>}
      <textarea className="json" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} />
      <div className="row"><button type="button" className="btn primary" onClick={() => apply(text)}>Apply JSON</button><span className="muted small">Then press Save to store it.</span></div>
    </div>
  );
}
