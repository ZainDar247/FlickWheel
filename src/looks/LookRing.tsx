import { useEffect, useRef } from "react";
import { bridge } from "../lib/bridge";
import type { LookId } from "../lib/looks";
import { resolveBehavior, resolveTheme, type Config } from "../lib/types";
import { detent } from "./detent";
import { Engine, type EngineOptions, type Look } from "./engine";
import { fan } from "./fan";
import { ferro } from "./ferro";
import { headline } from "./headline";
import { motion } from "./kit";
import { inkOn, plain } from "./palette";
import { quiet } from "./quiet";
import "./looks.css";

export type DrawnLook = Exclude<LookId, "classic">;
const MAKE: Record<DrawnLook, Look> = { quiet, detent, headline, fan, ferro };
/** Loaded before the first use: names are measured to fit, and a typeface that arrives later would change them. */
const FONTS: Partial<Record<DrawnLook, string[]>> = {
  detent: ["500 13px 'Barlow Semi'", "600 19px 'Barlow Semi'"], headline: ["800 40px Archivo", "600 13px Archivo"], fan: ["600 14px Bricolage"], ferro: ["500 12px Rubik", "600 18px Rubik"],
};

/** Pictures chosen for items. They are shown from memory at once and checked again each time the ring opens. */
class Pictures {
  private urls = new Map<string, string | undefined>();
  constructor(private changed: () => void) {}
  get = (src: string): string | undefined => {
    if (/^(data:|blob:)/i.test(src)) return src;
    if (!this.urls.has(src)) { this.urls.set(src, undefined); this.load(src); }
    return this.urls.get(src);
  };
  recheck() { for (const src of this.urls.keys()) this.load(src); }
  private load(src: string) {
    // a web address is tried out first, so a dead link gives the item's first letter or name instead of a broken picture
    const found = /^https?:/i.test(src) ? new Promise<string>((ok, no) => { const i = new Image(); i.onload = () => ok(src); i.onerror = no; i.src = src; }) : bridge.loadImage(src);
    found.catch(() => undefined).then((url) => { if (this.urls.get(src) !== url) { this.urls.set(src, url); this.changed(); } });
  }
}

export interface Ring { engine: Engine; pictures: Pictures }

/** Put a look into `root`. Call `dress` before opening it and after every change of the configuration. */
export function mount(root: HTMLElement, look: DrawnLook, options: EngineOptions = {}): Ring {
  let engine: Engine | undefined = undefined;
  const pictures = new Pictures(() => engine?.refresh());
  root.dataset.look = look;
  const e = (engine = new Engine(root, look, MAKE[look], { ...options, images: pictures.get }));
  const fonts = (FONTS[look] ?? []).filter((f) => !document.fonts.check(f));
  if (fonts.length) Promise.all(fonts.map((f) => document.fonts.load(f))).then(() => e.refresh()).catch(() => {});
  return { engine: e, pictures };
}

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export function dress({ engine: e }: Ring, cfg: Config) {
  const t = resolveTheme(cfg), accent = cfg.theme?.accent;
  motion.still = !t.animation || calm.matches;
  e.menu = cfg.menu;
  e.behavior = resolveBehavior(cfg);
  e.mode = t.mode;
  e.size = t.scale;
  e.root.dataset.mode = t.mode;
  const own = accent && CSS.supports("color", accent) ? accent : null;
  for (const [k, v] of [["--user-accent", own], ["--on-user-accent", own && inkOn(plain(own))]] as const) if (v) e.root.style.setProperty(k, v); else e.root.style.removeProperty(k);
}

/** Radius of the box a look is shown in, in Settings. */
const BOX: Record<DrawnLook, number> = { quiet: 184, detent: 220, headline: 196, fan: 296, ferro: 210 };

/** The real ring with its real behaviour, in Settings. Nothing is opened: `onRun` hears what would have been. */
export function LivePreview({ look, cfg, onRun, onShrunk }: { look: DrawnLook; cfg: Config; onRun: (label: string) => void; onShrunk: (shrunk: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null), ring = useRef<Ring>(undefined), run = useRef(onRun);
  run.current = onRun;
  useEffect(() => {
    let again: number | undefined;
    const reopen = (ms: number) => { window.clearTimeout(again); again = window.setTimeout(() => r.engine.openAt(0, 0), ms); };
    const r = mount(box.current!, look, { embed: true, onRun: (n) => { run.current(n.label ?? n.id); reopen(900); }, onClose: () => reopen(500) });
    ring.current = r;
    dress(r, cfg);
    r.engine.openAt(0, 0);
    return () => { window.clearTimeout(again); r.engine.destroy(); ring.current = undefined; };
  }, [look]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const r = ring.current;
    if (!r) return;
    dress(r, cfg); r.engine.refresh();
    const tell = () => onShrunk(r.engine.shrunk), size = new ResizeObserver(tell);
    size.observe(box.current!);
    return () => size.disconnect();
  }, [cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  // the box keeps its size: only the ring in it grows and shrinks
  return <div ref={box} className="look look-preview big" tabIndex={0} aria-label="Live preview of the ring" onKeyDown={(e) => ring.current?.engine.key(e.nativeEvent)} />;
}

/** Menu editor: shows where the selected item is; a click selects another one. */
export function EditPreview({ look, cfg, path, id, onPick }: { look: DrawnLook; cfg: Config; path: string[]; id: string | null; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null), ring = useRef<Ring>(undefined), pick = useRef(onPick);
  pick.current = onPick;
  const where = path.join("/");
  useEffect(() => {
    const r = mount(box.current!, look, { embed: true, onPick: (n) => pick.current(n.id) });
    ring.current = r;
    return () => { r.engine.destroy(); ring.current = undefined; };
  }, [look]);
  const show = () => {
    const r = ring.current;
    if (!r) return;
    const nodes = [];
    let lv = cfg.menu;
    for (const p of path) { const n = lv.find((c) => c.id === p); if (!n?.children) break; nodes.push(n); lv = n.children; }
    r.engine.show(nodes, id);
  };
  useEffect(() => {
    const r = ring.current!;
    dress(r, cfg);
    if (!r.engine.isOpen) r.engine.openAt(0, 0);
    show();
  }, [look, cfg, where, id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className="look look-preview" style={{ width: 2 * BOX[look] * 0.9 }} onPointerLeave={show} />;
}

/** A small still picture of a look, drawn with the user's own menu. */
export function Thumb({ look, cfg }: { look: DrawnLook; cfg: Config }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const r = mount(box.current!, look, { embed: true, extent: Math.min(BOX[look] - 8, 205) });
    const draw = () => {
      dress(r, { ...cfg, theme: { ...cfg.theme, look } });
      const { engine: e } = r;
      e.openAt(0, 0);
      const folder = cfg.menu.findIndex((n) => n.children?.length);
      e.show([], cfg.menu[folder >= 0 ? folder : Math.min(1, cfg.menu.length - 1)]?.id ?? null);
      e.settle();
    };
    draw();
    let live = true;
    document.fonts.ready.then(() => { if (live) draw(); });
    return () => { live = false; r.engine.destroy(); };
  }, [look, cfg]);
  return <div ref={box} className="look look-thumb" aria-hidden="true" />;
}
