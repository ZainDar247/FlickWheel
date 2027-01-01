import { useEffect, useState } from "react";
import { HowTo } from "../howto/HowTo";
import { UpdateSettings } from "./Updates";
import type { UpdateState } from "../lib/bridge";
import { bridge } from "../lib/bridge";
import { DEFAULT_BEHAVIOR, DEFAULT_LAYOUT, parseConfig, resolveBehavior, resolveTheme, triggersOf, packTriggers, type Config, type MouseButton, type ThemeConfig, type Trigger } from "../lib/types";
import { getLook, LOOKS, type LookId } from "../lib/looks";
import { LivePreview, Thumb } from "../looks/LookRing";
import { PRESETS, toHex } from "../lib/themePresets";
import { duplicateTrigger, takesOverTyping } from "../lib/checks";
import { ClassicThumb, RingPreview } from "./RingPreview";
import { ColorInput, Field, Slider } from "./widgets";
import starterConfig from "../../config.starter.json?raw";

type P = { cfg: Config; setCfg: (c: Config) => void };

// ---------------- Trigger ----------------
function keyName(e: KeyboardEvent): string | null {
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
const OVERRIDES: (keyof ThemeConfig)[] = ["accent", "sliceColor", "textColor", "mode"];

/** One card per look, each showing the user's own menu drawn that way. */
function LookPicker({ cfg, set }: { cfg: Config; set: (look: LookId) => void }) {
  const now = resolveTheme(cfg).look;
  return (
    <div className="look-grid" role="radiogroup" aria-label="Look of the ring">
      {LOOKS.map((l) => (
        <button type="button" key={l.id} role="radio" aria-checked={now === l.id} title={l.hint} className={"look-card" + (now === l.id ? " on" : "")} onClick={() => set(l.id)}>
          <span className="look-pic">{l.id === "classic" ? <ClassicThumb cfg={cfg} /> : <Thumb look={l.id} cfg={cfg} />}</span>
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

function Knob({ at }: { at: number }) {
  const ticks = Array.from({ length: 11 }, (_, i) => { const a = ((-135 + 27 * i) * Math.PI) / 180, p = (r: number) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; return `M${p(38)}L${p(43)}`; }).join("");
  return <svg className="knob" width="92" height="92" viewBox="-46 -46 92 92" aria-hidden="true"><path className="ticks" d={ticks} /><circle className="skirt" r="31" cy="3" /><circle className="cap" r="31" /><path className="mark" d="M0 -27V-15" transform={`rotate(${-135 + 270 * at})`} /></svg>;
}
/** Detent's front panel: the settings people change most, under the keys of the ring. */
export function QuickPanel({ cfg, setCfg }: P) {
  const th = resolveTheme(cfg), b = resolveBehavior(cfg), size = Math.round(th.scale * 100);
  const theme = (p: Partial<ThemeConfig>) => setCfg({ ...cfg, theme: { ...cfg.theme, ...p } }), behavior = (p: Partial<typeof b>) => setCfg({ ...cfg, behavior: { ...cfg.behavior, ...p } });
  const seg = (label: string, options: [string, boolean, () => void][]) => <div className="quick"><b>{label}</b><span className="seg">{options.map(([l, on, pick]) => <button type="button" key={l} aria-pressed={on} className={"seg-btn" + (on ? " on" : "")} onClick={pick}>{l}</button>)}</span></div>;
  return (
    <section className="pane quick-panel">
      <label className="dial"><Knob at={(size - 40) / 110} /><b>Ring size</b><Slider value={size} min={40} max={150} unit="%" onChange={(v) => theme({ scale: v / 100 })} /></label>
      <label className="dial"><Knob at={b.dwellMs / 1000} /><b>Hover time</b><Slider value={b.dwellMs} min={0} max={1000} step={10} unit=" ms" onChange={(dwellMs) => behavior({ dwellMs })} /></label>
      <div>
        {seg("Choose by", [["Hover", b.activation === "hover", () => behavior({ activation: "hover" })], ["Click", b.activation === "click", () => behavior({ activation: "click" })]])}
        {seg("Finish", [["Light", th.settingsMode === "light", () => theme({ mode: "light" })], ["Dark", th.settingsMode === "dark", () => theme({ mode: "dark" })]])}
      </div>
    </section>
  );
}

export function AppearanceTab({ cfg, setCfg }: P) {
  const th = resolveTheme(cfg), look = getLook(th.look), classic = look.id === "classic";
  const set = (p: Partial<ThemeConfig>) => setCfg({ ...cfg, theme: { ...cfg.theme, ...p } });
  // picking a theme starts from that theme's own colours: drop the colour overrides
  const pick = (id: string) => {
    const next = { ...cfg.theme, preset: id };
    for (const k of OVERRIDES) delete next[k];
    setCfg({ ...cfg, theme: next });
  };
  const hasOverrides = OVERRIDES.some((k) => cfg.theme?.[k] !== undefined);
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
        <Field group label="Light or dark" hint={classic ? "For the Settings window. The ring has its own colour themes, below." : undefined}>
          <span className="seg">
            <button type="button" className={"seg-btn" + (th.settingsMode === "light" ? " on" : "")} aria-pressed={th.settingsMode === "light"} onClick={() => set({ mode: "light" })}>Light</button>
            <button type="button" className={"seg-btn" + (th.settingsMode === "dark" ? " on" : "")} aria-pressed={th.settingsMode === "dark"} onClick={() => set({ mode: "dark" })}>Dark</button>
          </span>
        </Field>
        <Field label="Overall size" hint={shrunk && !classic ? "Too large for the preview, which shows it smaller. On the screen it has its full size." : "Scales the whole ring, text included."}>
          <Slider value={Math.round(th.scale * 100)} min={40} max={150} unit="%" onChange={(v) => set({ scale: v / 100 })} />
        </Field>
        <label className="check"><input type="checkbox" checked={th.animation} onChange={(e) => set({ animation: e.target.checked })} /> Animations</label>
        {!classic && look.accent && (
          <Field label="Highlight colour"><ColorInput value={cfg.theme?.accent} fallback={look.accent[th.mode]} onChange={(v) => set({ accent: v ?? undefined })} /></Field>
        )}

        {classic && <>
          <Field group label="Colour theme">
            <div className="theme-grid" role="radiogroup" aria-label="Colour theme">
              {PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  role="radio"
                  aria-checked={th.preset === p.id}
                  className={"theme-card" + (th.preset === p.id ? " on" : "")}
                  onClick={() => pick(p.id)}
                >
                  <span className="theme-swatch" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})` }}>
                    <span style={{ background: p.slice, borderColor: p.rim }} />
                  </span>
                  {p.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Centre size"><Slider value={cfg.theme?.innerRadius ?? DEFAULT_LAYOUT.innerRadius} min={30} max={140} unit=" px" onChange={(innerRadius) => set({ innerRadius })} /></Field>
          <Field label="Ring thickness"><Slider value={cfg.theme?.thickness ?? DEFAULT_LAYOUT.thickness} min={60} max={320} unit=" px" onChange={(thickness) => set({ thickness })} /></Field>
          <Field label="Gap between slices"><Slider value={cfg.theme?.gap ?? DEFAULT_LAYOUT.gap} min={0} max={24} unit=" px" onChange={(gap) => set({ gap })} /></Field>
          <Field label="Text size"><Slider value={cfg.theme?.fontSize ?? DEFAULT_LAYOUT.fontSize} min={9} max={24} unit=" px" onChange={(fontSize) => set({ fontSize })} /></Field>

          <details className="adv-colors" open={hasOverrides}>
            <summary>Advanced colour overrides</summary>
            <p className="field-hint">Optional: these sit on top of the chosen theme. Picking a theme clears them.</p>
            <Field label="Highlight colour"><ColorInput value={cfg.theme?.accent} fallback={toHex(th.accent)} onChange={(v) => set({ accent: v ?? undefined })} /></Field>
            <Field label="Slice colour"><ColorInput value={cfg.theme?.sliceColor} fallback={toHex(th.sliceColor)} onChange={(v) => set({ sliceColor: v ?? undefined })} /></Field>
            <Field label="Text colour"><ColorInput value={cfg.theme?.textColor} fallback={toHex(th.textColor)} onChange={(v) => set({ textColor: v ?? undefined })} /></Field>
            <button type="button" className="btn" disabled={!hasOverrides} onClick={() => pick(th.preset)}>Clear overrides</button>
          </details>
        </>}
      </div>
      <section className="pane preview sticky">
        {look.id === "classic" ? <RingPreview cfg={cfg} /> : <LivePreview key={look.id} look={look.id} cfg={cfg} onRun={setTried} onShrunk={setShrunk} />}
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
        Start productivity.larp when I sign in to Windows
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
    <div className="form wide">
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
      <label className="check">
        <input type="checkbox" checked={b.warpCursor} disabled={b.moveRing && resolveTheme(cfg).look !== "classic"} onChange={(e) => set({ warpCursor: e.target.checked })} />
        Move the cursor back to the centre when a folder opens (recommended)
      </label>
      {resolveTheme(cfg).look !== "classic" && <>
        <label className="check">
          <input type="checkbox" checked={b.moveRing} onChange={(e) => set({ moveRing: e.target.checked })} />
          Move the ring to the cursor when a folder opens
        </label>
        <p className="muted small">{b.moveRing ? "The ring follows your cursor, so the cursor stays where it is." : "Off: the ring stays where it opened."}</p>
      </>}
      <p className="muted small">Defaults: {DEFAULT_BEHAVIOR.dwellMs} ms, cursor back to the centre, ring stays in place.</p>
      <div className="head"><h4>Background</h4><HowTo id="startup-updates" /></div>
      <StartupToggle />
      <UpdateSettings state={update} on={b.checkForUpdates} setOn={(checkForUpdates) => set({ checkForUpdates })} />
      <div className="head"><h4>Keyboard (in the open menu)</h4><HowTo id="first-steps" /></div>
      <ul className="muted">
        <li><kbd>←</kbd> <kbd>↑</kbd> / <kbd>→</kbd> <kbd>↓</kbd> or <kbd>Tab</kbd> — move around the ring</li>
        <li><kbd>Enter</kbd> / <kbd>Space</kbd> — select · <kbd>Backspace</kbd> — back · <kbd>Esc</kbd> — close</li>
        <li>Click in the centre circle — close</li>
      </ul>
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
