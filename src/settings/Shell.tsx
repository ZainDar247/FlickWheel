import { useEffect, useRef, type ReactNode } from "react";
import { Braces, Keyboard, LayoutGrid, MousePointer2, Palette, type LucideIcon } from "lucide-react";
import { getLook, type LookId } from "../lib/looks";
import { resolveBehavior, resolveTheme, triggerSummary, type Config } from "../lib/types";

export type Tab = "menu" | "trigger" | "appearance" | "behavior" | "advanced";
export const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "menu", label: "Menu", icon: LayoutGrid },
  { id: "trigger", label: "Trigger", icon: Keyboard },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "behavior", label: "Behaviour", icon: MousePointer2 },
  { id: "advanced", label: "Advanced", icon: Braces },
];

export interface ShellProps {
  skin: LookId;
  cfg: Config | null;
  tab: Tab;
  setTab: (t: Tab) => void;
  dirty: boolean;
  status: { kind: "ok" | "warn" | "err"; msg: string } | null;
  /** Help, Undo, Revert and Save. */
  actions: ReactNode;
  banners: ReactNode;
  children: ReactNode;
}

function Tabs({ tab, setTab, icons = false, vertical = false }: { tab: Tab; setTab: (t: Tab) => void; icons?: boolean; vertical?: boolean }) {
  return (
    <div className="tabs" role="tablist" aria-orientation={vertical ? "vertical" : "horizontal"}>
      {TABS.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={"tab" + (tab === t.id ? " on" : "")} onClick={() => setTab(t.id)}>
          {icons && <t.icon size={18} strokeWidth={1.6} />}{t.label}
        </button>
      ))}
    </div>
  );
}
const Brand = () => <h1>productivity<span>.larp</span></h1>;
const Status = ({ status }: Pick<ShellProps, "status">) => (status ? <span className={"status " + status.kind} role="status">{status.msg}</span> : null);
const Dot = ({ dirty }: { dirty: boolean }) => (dirty ? <span className="dot" title="Unsaved changes" /> : null);

/** The frame of the Settings window: where you go from page to page. Each look has its own; the pages inside are shared. */
export function Shell(p: ShellProps) {
  const page = <main className="content" data-page={p.tab}>{p.children}</main>;
  const title = TABS.find((t) => t.id === p.tab)!.label;
  switch (p.skin) {
    case "quiet":
    case "ferro":
      return (
        <div className="settings side">
          <nav className="side-nav">{p.skin === "ferro" && <LiquidEdge tab={p.tab} />}<Brand /><Tabs tab={p.tab} setTab={p.setTab} icons={p.skin === "quiet"} vertical /></nav>
          <div className="side-main">
            <header className="top"><h2>{title}</h2><span className="spacer" /><Status status={p.status} /><Dot dirty={p.dirty} />{p.actions}</header>
            {p.banners}{page}
          </div>
        </div>
      );
    case "detent": {
      const n = p.cfg?.menu.length ?? 0;
      return (
        <div className="settings panel-front">
          <header className="top">
            <Brand />
            <span className={"lcd " + (p.status?.kind ?? "")} role="status">{p.status?.msg ?? (p.dirty ? "Changed. Press Save to use it." : `${n} on the ring. Everything is saved.`)}</span>
            {p.actions}
          </header>
          <Tabs tab={p.tab} setTab={p.setTab} />
          {p.banners}{page}
        </div>
      );
    }
    case "headline":
      return <Bands {...p} />;
    case "fan":
      return (
        <div className="settings">
          <header className="top"><Brand /><Tabs tab={p.tab} setTab={p.setTab} /><span className="spacer" /><Status status={p.status} /><Dot dirty={p.dirty} />{p.actions}</header>
          {p.banners}{page}
        </div>
      );
    case "classic":
      return (
        <div className="settings">
          <header className="top"><Brand /><Tabs tab={p.tab} setTab={p.setTab} /><span className="spacer" /><Status status={p.status} /><Dot dirty={p.dirty} />{p.actions}</header>
          {p.banners}{page}
        </div>
      );
  }
}

/** Headline: every page is a coloured band with a giant title; the open one unfolds. */
function Bands(p: ShellProps) {
  const inShort = (t: Tab): string => {
    if (!p.cfg) return "";
    const th = resolveTheme(p.cfg), b = resolveBehavior(p.cfg);
    switch (t) {
      case "menu": return `${p.cfg.menu.length} on the ring`;
      case "trigger": return triggerSummary(p.cfg);
      case "appearance": return `${getLook(th.look).label}, ${Math.round(th.scale * 100)}%`;
      case "behavior": return b.activation === "click" ? "Click" : `Rest ${b.dwellMs} ms`;
      case "advanced": return "JSON";
    }
  };
  return (
    <div className="settings bands" role="tablist" aria-orientation="vertical">
      {TABS.map((t) => {
        const on = t.id === p.tab;
        return (
          <section key={t.id} className={on ? "band on" : "band"} data-band={t.id}>
            <h2>
              <button type="button" role="tab" aria-selected={on} className="band-title" onClick={() => p.setTab(t.id)}>{t.label}</button>
              {on ? <><Status status={p.status} /><Dot dirty={p.dirty} />{p.actions}</> : <em>{inShort(t.id)}</em>}
            </h2>
            {on && <div className="band-body">{p.banners}<main className="content" data-page={p.tab}>{p.children}</main></div>}
          </section>
        );
      })}
    </div>
  );
}

/** Ferro: the side bar is the same liquid as the ring. Its edge swells towards the page you are on. */
function LiquidEdge({ tab }: { tab: Tab }) {
  const svg = useRef<SVGSVGElement>(null), target = useRef(0), wake = useRef(() => {});
  useEffect(() => {
    const N = 90, W = 212, x = new Float32Array(N), v = new Float32Array(N), s = svg.current!, nav = s.parentElement!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, last = 0, first = true;
    const draw = (now: number) => {
      raf = 0;
      const H = nav.clientHeight, dt = Math.min(0.03, (now - last) / 1000 || 0.016), T = (i: number) => 26 * Math.exp(-Math.pow(((i / (N - 1)) * H - target.current) / 36, 2));
      last = now;
      let moving = 0;
      if (first || still.matches) { for (let i = 0; i < N; i++) { x[i] = T(i); v[i] = 0; } first = false; }
      else {
        let n = Math.max(1, Math.ceil(dt / 0.004));
        const h = dt / n;
        while (n--) {
          for (let i = 0; i < N; i++) v[i] += (420 * (T(i) - x[i]) - 17 * v[i] + 5200 * ((x[i + 1] ?? x[i]) + (x[i - 1] ?? x[i]) - 2 * x[i])) * h;
          for (let i = 0; i < N; i++) { x[i] += v[i] * h; moving += Math.abs(v[i]); }
        }
      }
      const line = (off: number) => Array.from(x, (d, i) => `${i ? "L" : "M"}${(W + d - off).toFixed(1)} ${((i / (N - 1)) * H).toFixed(1)}`).join("");
      s.children[0].setAttribute("d", `${line(0)}L0 ${H}L0 0Z`);
      s.children[1].setAttribute("d", line(5));
      if (moving > 4) raf = requestAnimationFrame(draw);
    };
    wake.current = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); } };
    const size = new ResizeObserver(() => wake.current());
    size.observe(nav);
    return () => { cancelAnimationFrame(raf); size.disconnect(); wake.current = () => {}; };
  }, []);
  useEffect(() => {
    const on = svg.current!.parentElement!.querySelector<HTMLElement>(".tab.on");
    if (on) target.current = on.offsetTop + on.offsetHeight / 2 + (on.offsetParent === svg.current!.parentElement ? 0 : (on.offsetParent as HTMLElement).offsetTop);
    wake.current();
  }, [tab]);
  return <svg ref={svg} className="liquid" aria-hidden="true"><path className="body" /><path className="edge" /></svg>;
}
