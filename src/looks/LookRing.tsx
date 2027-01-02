import { useEffect, useRef } from "react";
import { bridge } from "../lib/bridge";
import type { LookId } from "../lib/looks";
import { resolveBehavior, resolveTheme, type Config } from "../lib/types";
import { astrolabe } from "./astrolabe";
import { departures } from "./departures";
import { detent } from "./detent";
import { draft } from "./draft";
import { Engine, type EngineOptions, type Look } from "./engine";
import { fan } from "./fan";
import { ferro } from "./ferro";
import { headline } from "./headline";
import { motion } from "./kit";
import { mobile } from "./mobile";
import { inkOn, plain } from "./palette";
import { FAMILIES, resolveCustom, type Custom } from "./options";
import { patch } from "./patch";
import { pebble } from "./pebble";
import { pond } from "./pond";
import { quest } from "./quest";
import { quiet } from "./quiet";
import { riot } from "./riot";
import { rose } from "./rose";
import { stitch } from "./stitch";
import { umbra } from "./umbra";
import "./looks.css";

const MAKE: Record<LookId, Look> = { quiet, detent, headline, fan, ferro, pebble, rose, departures, quest, riot, astrolabe, umbra, patch, pond, draft, mobile, stitch };
/** Loaded before the first use: names are measured to fit, and a typeface that arrives later would change them. */
const FONTS: Partial<Record<LookId, string[]>> = {
  detent: ["500 13px 'Barlow Semi'", "600 19px 'Barlow Semi'"], headline: ["800 40px Archivo", "600 13px Archivo"], fan: ["600 14px Bricolage"], ferro: ["500 12px Rubik", "600 18px Rubik"],
  rose: ["500 15px Grenze", "500 23px Gotisch"], departures: ["500 13px 'Barlow Semi'", "600 28px 'Barlow Semi'"], quest: ["400 19px Jersey"], riot: ["800 14px Archivo"], astrolabe: ["400 14px Marcellus"],
  umbra: ["600 12px 'Red Hat'"], patch: ["400 12px B612", "700 15px B612"], pond: ["500 12px Kaisei", "700 15px Kaisei"], draft: ["400 13px 'Share Tech'"], mobile: ["600 13px Jost"], stitch: ["700 12px Grandstander"],
};

/**
 * The same picture is often on several rings at once: read it once at a time, and keep one copy. The rings get a short
 * blob: address for it; a data: address holds the whole picture and would be copied into the drawing again and again.
 */
const read = new Map<string, { data: string; url: string }>(), reading = new Map<string, Promise<string>>();
function readPicture(src: string): Promise<string> {
  let p = reading.get(src);
  if (!p) {
    p = bridge.loadImage(src).then((data) => {
      const old = read.get(src);
      if (old?.data === data) return old.url;
      const now = { data, url: shortUrl(data) };
      read.set(src, now);
      if (old && old.url !== old.data) window.setTimeout(() => URL.revokeObjectURL(old.url), 5000); // rings still showing it get the new one first
      return now.url;
    }).finally(() => reading.delete(src));
    reading.set(src, p);
  }
  return p;
}
function shortUrl(data: string): string {
  const m = /^data:([^;,]+);base64,/.exec(data);
  if (!m) return data;
  const raw = atob(data.slice(m[0].length)), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: m[1] }));
}

/** Pictures chosen for items. They are shown from memory at once and checked again each time the ring opens. */
class Pictures {
  private urls = new Map<string, string | undefined>();
  constructor(private changed: () => void) {}
  get = (src: string): string | undefined => {
    if (/^(data:|blob:)/i.test(src)) return src;
    if (!this.urls.has(src)) { this.urls.set(src, read.get(src)?.url); this.load(src); }
    return this.urls.get(src);
  };
  recheck() { for (const src of this.urls.keys()) this.load(src); }
  private load(src: string) {
    // a web address is tried out first, so a dead link gives the item's first letter or name instead of a broken picture
    const found = /^https?:/i.test(src) ? new Promise<string>((ok, no) => { const i = new Image(); i.onload = () => ok(src); i.onerror = no; i.src = src; }) : readPicture(src);
    found.catch(() => undefined).then((url) => { if (this.urls.get(src) !== url) { this.urls.set(src, url); this.changed(); } });
  }
}

export interface Ring { engine: Engine; pictures: Pictures }

/** Put a look into `root`. Call `dress` before opening it and after every change of the configuration. */
export function mount(root: HTMLElement, look: LookId, options: EngineOptions = {}): Ring {
  let engine: Engine | undefined = undefined;
  const pictures = new Pictures(() => engine?.refresh());
  root.dataset.look = look;
  const e = (engine = new Engine(root, look, MAKE[look], resolveCustom(undefined, look), { ...options, images: pictures.get }));
  loadFonts(e, FONTS[look] ?? []);
  return { engine: e, pictures };
}

function loadFonts(e: Engine, list: string[]) {
  const missing = list.filter((f) => !document.fonts.check(f));
  if (missing.length) Promise.all(missing.map((f) => document.fonts.load(f))).then(() => e.refresh()).catch(() => {});
}

const COLOURS = ["ring", "centre", "text", "accent", "border", "dial", "keys"] as const;
/** The customizations as style: looks.css uses these variables where it would use the look's own values. */
function style(root: HTMLElement, c: Custom) {
  const ink = (of?: string) => of && inkOn(plain(of));
  const vars: Record<string, string | undefined> = {
    "--u-ring": c.ring, "--u-centre": c.centre, "--u-border": c.border, "--u-dial": c.dial, "--u-keys": c.keys, "--user-accent": c.accent, "--on-user-accent": ink(c.accent),
    // on a colour of the user's own, the text stays readable unless they picked its colour too
    "--u-text": c.text ?? ink(c.ring), "--u-ctext": c.text ?? ink(c.centre ?? c.ring), "--u-ktext": c.text ?? ink(c.keys ?? c.ring), "--u-ground": ink(c.text),
    "--bw": String(c.borderWidth), "--ts": String(c.textSize / 100), "--ct": String(c.centreText / 100), "--weight": String(c.weight), "--shade": String(c.shadow / 100), "--line": String(c.line / 100), "--shine": String(c.shine / 100),
  };
  for (const k in vars) if (vars[k] !== undefined) root.style.setProperty(k, vars[k]!); else root.style.removeProperty(k);
  root.style.fontFamily = FAMILIES[c.font] ?? "";
  for (const k of ["ring", "centre", "text", "dial", "keys"] as const) root.toggleAttribute(`data-own-${k}`, c[k] !== undefined);
}

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export function dress({ engine: e }: Ring, cfg: Config) {
  const t = resolveTheme(cfg), c = resolveCustom(cfg.theme, e.look);
  for (const k of COLOURS) if (c[k] !== undefined && !CSS.supports("color", c[k]!)) c[k] = undefined;
  motion.still = !t.animation || calm.matches;
  e.menu = cfg.menu;
  e.behavior = resolveBehavior(cfg);
  e.mode = t.mode;
  e.size = t.scale;
  e.root.dataset.mode = t.mode;
  style(e.root, c);
  if (JSON.stringify(c) !== JSON.stringify(e.c)) {
    if (c.font !== e.c.font) loadFonts(e, { barlow: ["500 13px 'Barlow Semi'", "600 19px 'Barlow Semi'"], archivo: ["600 13px Archivo"], bricolage: ["600 14px Bricolage"], rubik: ["500 12px Rubik"], grenze: ["500 15px Grenze"], jersey: ["400 19px Jersey"], marcellus: ["400 14px Marcellus"],
      redhat: ["600 12px 'Red Hat'"], b612: ["400 12px B612", "700 15px B612"], kaisei: ["500 12px Kaisei", "700 15px Kaisei"], sharetech: ["400 13px 'Share Tech'"], jost: ["600 13px Jost"], grandstander: ["700 12px Grandstander"] }[c.font] ?? []);
    e.remake(c);
    e.refresh();
  }
}

/** Radius of the box a look is shown in, in Settings. */
const BOX: Record<LookId, number> = { quiet: 184, detent: 220, headline: 196, fan: 303, ferro: 210, pebble: 168, rose: 208, departures: 228, quest: 210, riot: 218, astrolabe: 210, umbra: 212, patch: 212, pond: 212, draft: 212, mobile: 206, stitch: 212 };

/** The real ring with its real behaviour, in Settings. Nothing is opened: `onRun` hears what would have been. */
export function LivePreview({ look, cfg, onRun, onShrunk }: { look: LookId; cfg: Config; onRun: (label: string) => void; onShrunk: (shrunk: boolean) => void }) {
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

/** In the menu editor the ring fills its place, whatever size was chosen for the screen; up to this, so that it doesn't get huge. */
const EDIT_SIZE = 1.25;

/** Menu editor: shows where the selected item is; a click selects another one. */
export function EditPreview({ look, cfg, path, id, onPick }: { look: LookId; cfg: Config; path: string[]; id: string | null; onPick: (id: string) => void }) {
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
    r.engine.size = EDIT_SIZE;
    if (!r.engine.isOpen) r.engine.openAt(0, 0);
    show();
  }, [look, cfg, where, id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className="look look-preview" style={{ width: 2 * BOX[look] * 0.9 }} onPointerLeave={show} />;
}

/** A small still picture of a look, drawn with the user's own menu. Drawing it costs time, so it waits until the user pauses, and only happens if this look is affected. */
export function Thumb({ look, cfg }: { look: LookId; cfg: Config }) {
  const box = useRef<HTMLDivElement>(null), ring = useRef<Ring>(undefined), latest = useRef(cfg);
  latest.current = cfg;
  const draw = () => {
    const r = ring.current, { current: now } = latest;
    if (!r) return;
    dress(r, { ...now, theme: { ...now.theme, look } });
    const { engine: e } = r;
    e.openAt(0, 0);
    const folder = now.menu.findIndex((n) => n.children?.length);
    e.show([], now.menu[folder >= 0 ? folder : Math.min(1, now.menu.length - 1)]?.id ?? null);
    e.settle();
  };
  useEffect(() => {
    const r = (ring.current = mount(box.current!, look, { embed: true, extent: Math.min(BOX[look] - 8, 205) }));
    draw();
    document.fonts.ready.then(draw);
    return () => { r.engine.destroy(); ring.current = undefined; };
  }, [look]); // eslint-disable-line react-hooks/exhaustive-deps
  const { mode, accent, scale, animation, custom } = cfg.theme ?? {}, first = useRef(true);
  const shows = JSON.stringify([mode, accent, scale, animation, custom?.[look]]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = window.setTimeout(draw, 250);
    return () => window.clearTimeout(t);
  }, [shows, cfg.menu]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className="look look-thumb" aria-hidden="true" />;
}
