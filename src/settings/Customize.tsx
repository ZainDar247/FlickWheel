import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { getLook, type LookId } from "../lib/looks";
import type { Config } from "../lib/types";
import { COLOUR_SETS, defaultFor, GROUPS, labelFor, optionsFor, resolveCustom, type Option, type Value } from "../looks/options";
import { plain } from "../looks/palette";

/** Which of a look's own colours (the variables in looks.css) an option replaces; "" where every item brings its own. */
const SOURCE: Record<string, Partial<Record<LookId, string>>> = {
  ring: { quiet: "--face", detent: "--body", headline: "--pap", fan: "", ferro: "--liq", pebble: "--peb", rose: "--stone", departures: "--gate", quest: "--win", riot: "--shard", astrolabe: "--enamel", umbra: "--slab", patch: "--f0", pond: "--w0", draft: "--paper", mobile: "", stitch: "--l0" },
  centre: { quiet: "--inn", detent: "--dface", headline: "--pap", fan: "--hub", rose: "--chub", departures: "--board", riot: "--sun", astrolabe: "--chub", umbra: "--chub", patch: "--chub", pond: "--chub", mobile: "--chub", stitch: "--chub" },
  accent: { quiet: "--acc", detent: "--or", headline: "", fan: "", ferro: "--hot", pebble: "--hl", rose: "", departures: "--yel", quest: "--gold", riot: "--yel", astrolabe: "--hl", umbra: "--sunlit", patch: "", pond: "--q0", draft: "--hl", mobile: "--hl", stitch: "--th" }, border: { quiet: "--edge", detent: "--edge", headline: "", fan: "--edge", ferro: "--eln", pebble: "", rose: "--lead", departures: "--gedge", quest: "--wline", riot: "--rline", astrolabe: "", umbra: "", patch: "--prim", pond: "--bank", draft: "--ln", mobile: "", stitch: "--hem" },
  text: { quiet: "--ink", detent: "--ink", headline: "--ink", fan: "--ink", ferro: "--ink", pebble: "--ink", rose: "--ink", departures: "--ink", quest: "--ink", riot: "--ink", astrolabe: "--ink", umbra: "--ink", patch: "--ink", pond: "--ink", draft: "--ink", mobile: "", stitch: "--ink" }, dial: { detent: "--coll" }, keys: { detent: "--key", umbra: "--key", pond: "--pf" },
};
const seen = new Map<string, string>();
/** The colour it has when the user doesn't choose one, as #rrggbb; undefined if there is no single one. */
function ownColour(key: string, look: LookId, mode: string): string | undefined {
  const name = SOURCE[key]?.[look];
  if (!name) return undefined;
  const id = look + mode + name;
  if (!seen.has(id)) {
    const e = document.body.appendChild(document.createElement("div"));
    e.className = "look"; e.dataset.look = look; e.dataset.mode = mode;
    const css = plain(getComputedStyle(e).getPropertyValue(name).trim());
    e.remove();
    seen.set(id, css.startsWith("#") ? css : "#" + (css.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, "0")).join(""));
  }
  return seen.get(id);
}

/** Everything that can be changed about the chosen ring. Each look keeps its own choices. */
export function Customize({ cfg, look, mode, onChange }: { cfg: Config; look: LookId; mode: "dark" | "light"; onChange: (own: Record<string, Value> | undefined) => void }) {
  const own = cfg.theme?.custom?.[look] ?? {}, now = resolveCustom(cfg.theme, look) as unknown as Record<string, Value | undefined>, all = optionsFor(look);
  const [open, setOpen] = useState<string[]>(["colours"]);
  const put = (p: Record<string, Value | undefined>) => {
    const next = { ...own, ...p } as Record<string, Value>;
    for (const o of all) if (next[o.key] === undefined || next[o.key] === defaultFor(o, look)) delete next[o.key]; // only what differs is kept
    onChange(Object.keys(next).length ? next : undefined);
  };
  const row = (o: Option) => {
    const v = now[o.key], changed = own[o.key] !== undefined, label = labelFor(o, look), own_ = o.type === "color" ? ownColour(o.key, look, mode) : undefined;
    return (
      <div className={"opt " + o.type} key={o.key} data-opt={o.key}>
        <label>
          <span>{label}</span>
          {o.type === "range" && <><output>{v}{o.unit}</output><input type="range" min={o.min} max={o.max} step={o.step} value={v as number} onChange={(e) => put({ [o.key]: +e.target.value })} /></>}
          {o.type === "choice" && <select value={v as string} onChange={(e) => put({ [o.key]: e.target.value })}>{Object.entries(o.choices!).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>}
          {o.type === "color" && <><em>{v === undefined ? (own_ ? "" : o.key === "border" ? "None" : "Each its own") : String(v)}</em><input type="color" value={v === undefined ? own_ ?? "#808080" : toHex(String(v))} data-unset={v === undefined && !own_ ? "" : undefined} onChange={(e) => put({ [o.key]: e.target.value })} /></>}
          {o.type === "toggle" && <span className="check"><input type="checkbox" checked={v as boolean} onChange={(e) => put({ [o.key]: e.target.checked })} /></span>}
        </label>
        <button type="button" className="undo" title={`${label}: back to normal`} aria-label={`${label}: back to normal`} disabled={!changed} onClick={() => put({ [o.key]: undefined })}><RotateCcw size={13} /></button>
      </div>
    );
  };
  return (
    <div className="customize">
      {GROUPS.map((g) => {
        const list = all.filter((o) => o.group === g.id), n = list.filter((o) => own[o.key] !== undefined).length, on = open.includes(g.id);
        if (!list.length) return null;
        return (
          <section key={g.id} data-group={g.id}>
            <button type="button" className="fold" aria-expanded={on} onClick={() => setOpen((o) => (on ? o.filter((x) => x !== g.id) : [...o, g.id]))}><i aria-hidden="true" />{g.label}{n > 0 && <small>{n} changed</small>}</button>
            {on && g.id === "colours" && (
              <div className="sets" role="group" aria-label="Ready-made colours">
                {COLOUR_SETS.map((s) => <button type="button" key={s.id} title={s.label} aria-label={s.label} aria-pressed={Object.entries(s.colours).every(([k, c]) => !all.some((o) => o.key === k) || own[k] === c)}
                  style={{ background: `linear-gradient(135deg, ${s.colours.ring} 50%, ${s.colours.accent} 50%)` }} onClick={() => put(Object.fromEntries(all.filter((o) => o.type === "color").map((o) => [o.key, s.colours[o.key]])))} />)}
              </div>
            )}
            {on && list.map(row)}
          </section>
        );
      })}
      <button type="button" className="btn" disabled={!Object.keys(own).length} onClick={() => onChange(undefined)}>Reset {getLook(look).label}</button>
    </div>
  );
}
/** A colour picker only takes #rrggbb. */
const toHex = (c: string) => { const p = plain(c); return p.startsWith("#") ? p : "#" + (p.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, "0")).join(""); };
