import { COMMAND } from "../lib/brand";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CirclePlay, Copy, Search, X } from "lucide-react";
import { bridge } from "../lib/bridge";
import { TABS, type Tab } from "../settings/Shell";
import { findGuides, guideById, guidesFor, stepAt, timing, type Guide } from "./guides";

const file = (name: string) => `${bridge.native ? "/ui" : ""}/howto/${name}`;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** What the help window shows: the guides of a page, all guides, or one guide (and where its Back button leads). */
export type Help = { list: Tab | "all" } | { guide: string; from?: Tab | "all" };

/** Opens the help window on top of the page you are on. */
const Open = createContext<(help: Help) => void>(() => {});
export const HelpContext = Open.Provider;

/** The ? of a page: all guides about it. */
export function PageHelp({ tab }: { tab: Tab }) {
  const open = useContext(Open), name = TABS.find((t) => t.id === tab)!.label;
  return <button type="button" className="ask page" title={`How to: ${name}`} aria-label={`How-to guides for ${name}`} onClick={() => open({ list: tab })}>?</button>;
}
/** A small ? next to the thing that one guide explains. */
export function HowTo({ id, label }: { id: string; label?: string }) {
  const open = useContext(Open), g = guideById(id);
  if (!g) return null;
  return <button type="button" className={label ? "ask wide" : "ask"} title={`How to: ${g.title}`} aria-label={`How to: ${g.title}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); open({ guide: id, from: g.tab }); }}>{label ? <><CirclePlay size={15} /> {label}</> : "?"}</button>;
}

function Command({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="command" title="Copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {}); }}>
      <code>{text}</code>{done ? <Check size={14} aria-label="Copied" /> : <Copy size={14} aria-label="Copy" />}
    </button>
  );
}

/** The video with its steps: the step being shown is marked, and a click on a step goes there. */
export function GuideView({ guide, goTo }: { guide: Guide; goTo: (tab: Tab) => void }) {
  const video = useRef<HTMLVideoElement>(null), t = timing(guide.id);
  const [now, setNow] = useState(0), [failed, setFailed] = useState(false), [started, setStarted] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v || calm()) return; // with Windows' animations off it waits for a click
    v.play().catch(() => {});
  }, [guide.id]);
  const jump = (i: number) => { const v = video.current; if (!v || !t) return; v.currentTime = t.at[i] + 0.01; setNow(t.at[i]); v.play().catch(() => {}); };
  const at = t && started ? stepAt(t.at, now) : -1;
  return (
    <div className="guide">
      {t && !failed && (
        <video ref={video} key={guide.id} src={file(`${guide.id}.webm`)} poster={file(`${guide.id}.jpg`)} controls muted playsInline controlsList="nodownload noremoteplayback noplaybackrate" disablePictureInPicture
          aria-label={`Video: ${guide.title}`} onPlay={() => setStarted(true)} onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} onError={() => setFailed(true)} />
      )}
      <div className="guide-text">
        <p className="muted">{guide.summary}</p>
        <ol>
          {guide.steps.map((s, i) => (
            <li key={i} className={i === at ? "on" : undefined} aria-current={i === at ? "step" : undefined}>
              {t && !failed ? <button type="button" onClick={() => jump(i)} title="Go to this part of the video">{s}</button> : s}
            </li>
          ))}
        </ol>
        <button type="button" className="btn primary" onClick={() => goTo(guide.tab)}>Try it now <ArrowRight size={14} /></button>
        <details>
          <summary>With the {COMMAND} command</summary>
          {guide.commands.map((c) => <Command key={c} text={c} />)}
        </details>
      </div>
    </div>
  );
}

function Cards({ guides, open }: { guides: Guide[]; open: (id: string) => void }) {
  return (
    <div className="guide-grid">
      {guides.map((g) => {
        const t = timing(g.id);
        return (
          <button type="button" key={g.id} className="guide-card" onClick={() => open(g.id)}>
            <span className="guide-pic">{t && <img src={file(`${g.id}.jpg`)} alt="" />}<CirclePlay size={34} strokeWidth={1.5} />{t && <em>{clock(t.seconds)}</em>}</span>
            <b>{g.title}</b><span className="muted small">{g.summary}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The help window: a page's guides, all guides with a search box, or one guide with its video. */
export function HelpDialog({ help, setHelp, tab, goTo }: { help: Help | null; setHelp: (h: Help | null) => void; tab: Tab; goTo: (tab: Tab) => void }) {
  const dialog = useRef<HTMLDialogElement>(null), body = useRef<HTMLDivElement>(null), [q, setQ] = useState("");
  const shown = !!help;
  useEffect(() => { const d = dialog.current; if (shown && d && !d.open) d.showModal(); }, [shown]);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [help]);
  if (!help) return null;
  const g = "guide" in help ? guideById(help.guide) : undefined, list = "list" in help ? help.list : help.from ?? "all";
  const title = g ? g.title : list === "all" ? "All how-to guides" : `How to: ${TABS.find((t) => t.id === list)!.label}`, found = findGuides(q);
  const open = (id: string) => setHelp({ guide: id, from: list });
  return (
    <dialog ref={dialog} className="help" aria-label={title} onClose={() => { setQ(""); setHelp(null); }} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="help-head">
        {(g || list === "all") && <button type="button" className="icon-btn" aria-label="Back" title="Back" onClick={() => setHelp(g ? { list } : { list: tab })}><ArrowLeft size={18} /></button>}
        <h3>{title}</h3>
        {!g && list !== "all" && <button type="button" className="btn" onClick={() => setHelp({ list: "all" })}>All guides</button>}
        <button type="button" className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </div>
      <div className="help-body" ref={body}>
        {g ? <GuideView key={g.id} guide={g} goTo={(t) => { dialog.current?.close(); goTo(t); }} />
          : list === "all" ? <>
            <label className="guide-search"><Search size={16} /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you want to do?" aria-label="Search the guides" /></label>
            {found.length ? <Cards guides={found} open={open} /> : <p className="muted">Nothing found for “{q}”. Try another word, such as “website” or “shortcut”.</p>}
          </> : <Cards guides={guidesFor(list)} open={open} />}
      </div>
    </dialog>
  );
}
