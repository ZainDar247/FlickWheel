/** In which programs the ring opens with this folder. */
import { useState } from "react";
import { X } from "lucide-react";
import { bridge, type OpenProgram } from "../lib/bridge";
import { plainName } from "../lib/programs";
import type { NodeT } from "../lib/types";
import { SheetButton } from "./Typing";

function Choose({ has, toggle }: { has: string[]; toggle: (file: string) => void }) {
  const [open, setOpen] = useState<OpenProgram[] | null>(null), [err, setErr] = useState<string | null>(null);
  const look = () => { setErr(null); bridge.openPrograms().then(setOpen).catch((e) => setErr((e as Error).message)); };
  const [asked, setAsked] = useState(false);
  if (!asked) { setAsked(true); look(); }
  const browse = async () => { const f = await bridge.pickFile({ extensions: ["exe"], title: "Choose a program" }); const name = f?.split(/[\\/]/).pop(); if (name && !has.some((h) => plainName(h) === plainName(name))) toggle(name); };
  return (
    <div className="programs">
      <p className="muted">These are open right now:</p>
      {open?.map((p) => <label key={p.file} className="check"><input type="checkbox" checked={has.some((h) => plainName(h) === plainName(p.file))} onChange={() => toggle(p.file)} /> {p.name} <span className="muted small">{p.file}</span></label>)}
      {err ? <p className="field-hint warn">{err}</p> : !open ? <p className="muted">Looking…</p> : !open.length && <p className="muted">No other program has a window open.</p>}
      <p className="muted small">Not in the list? Open the program and look again, or choose its file.</p>
      <div className="row"><button type="button" className="btn" onClick={look}>Look again</button><button type="button" className="btn" onClick={() => void browse()}>Choose its file…</button></div>
    </div>
  );
}

export function ProgramsEditor({ node, set }: { node: NodeT; set: (p: Partial<NodeT>) => void }) {
  const has = node.programs ?? [];
  const put = (programs: string[]) => set(programs.length ? { programs } : { programs: undefined, onlyThere: undefined });
  const toggle = (file: string) => { const left = has.filter((h) => plainName(h) !== plainName(file)); put(left.length < has.length ? left : [...has, file]); };
  return (
    <>
      <span className="programs-row">
        {has.map((p) => <span key={p} className="program">{p.replace(/\.exe$/i, "")}<button type="button" aria-label={`Remove ${p}`} title="Remove" onClick={() => toggle(p)}><X size={13} strokeWidth={2.4} /></button></span>)}
        <SheetButton text={has.length ? "Change…" : "Choose programs…"} title="Open the ring here in"><Choose has={has} toggle={toggle} /></SheetButton>
      </span>
      {has.length > 0 && <label className="check"><input type="checkbox" checked={!!node.onlyThere} onChange={(e) => set({ onlyThere: e.target.checked || undefined })} /> Hide this folder in all other programs</label>}
    </>
  );
}
