/** Small tools shared by the looks: geometry, springs, text fitting, icons as SVG markup. Angles are in radians, clockwise from 12 o'clock. */
import { icons } from "lucide-react";

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const pol = (r: number, a: number): [number, number] => [r * Math.sin(a), -r * Math.cos(a)];
export const angOf = (x: number, y: number) => (Math.atan2(x, -y) + TAU) % TAU;
/** The same angle, written as the turn closest to `to`. */
export const near = (a: number, to: number) => {
  let d = (a - to) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return to + d;
};
export const f1 = (v: number) => v.toFixed(2);

const NS = "http://www.w3.org/2000/svg";
type Attrs = Record<string, string | number>;
export const set = <T extends Element>(n: T, at: Attrs): T => { for (const k in at) n.setAttribute(k, String(at[k])); return n; };
export function el<K extends keyof SVGElementTagNameMap>(tag: K, at: Attrs = {}, parent?: Element): SVGElementTagNameMap[K] {
  const n = set(document.createElementNS(NS, tag), at);
  parent?.appendChild(n);
  return n;
}
/** Everything that comes from the config goes through this before it becomes markup. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// ---------------- motion ----------------
/** Motion off: the user's choice in Settings, or Windows' "animation effects" setting. */
export const motion = { still: false };

/** A damped spring; it jumps when motion is off. */
export class Spring {
  t: number; v = 0;
  constructor(public x: number, public k = 700, public c = 42) { this.t = x; }
  to(t: number) { this.t = t; if (motion.still) this.snap(t); return this; }
  snap(x: number) { this.x = this.t = x; this.v = 0; return this; }
  step(dt: number) {
    if (motion.still) return void this.snap(this.t);
    let n = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / n;
    while (n--) { this.v += (this.k * (this.t - this.x) - this.c * this.v) * h; this.x += this.v * h; }
  }
}
export const ease = {
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  out5: (t: number) => 1 - Math.pow(1 - t, 5),
  io: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};
/** 0..1 progress of something that started at `t0`. */
export const prog = (now: number, t0: number, ms: number, delay = 0) => (motion.still || ms <= 0 ? 1 : clamp((now - t0 - delay) / ms, 0, 1));

// ---------------- shapes ----------------
/** A ring sector with rounded corners and a constant-width gap. */
export function sector(r0: number, r1: number, a0: number, a1: number, cr = 0, gap = 0): string {
  if (a1 - a0 >= TAU - 0.001) a1 = a0 + TAU - 0.001;
  const g0 = Math.min(gap / 2 / r0, (a1 - a0) * 0.4), g1 = Math.min(gap / 2 / r1, (a1 - a0) * 0.4);
  const o0 = a0 + g1, o1 = a1 - g1, i0 = a0 + g0, i1 = a1 - g0;
  const c = Math.min(cr, (r1 - r0) / 2, ((o1 - o0) * r1) / 2, ((i1 - i0) * r0) / 2);
  const P = (r: number, a: number) => pol(r, a).map(f1).join(" ");
  const mix = (a: number, b: number, r: number) => P(r, lerp(a, b, (r - r0) / (r1 - r0 || 1)));
  const d1 = c / r1, d0 = c / r0, L = (x: number) => (x > Math.PI ? 1 : 0);
  return `M${P(r1, o0 + d1)}A${f1(r1)} ${f1(r1)} 0 ${L(o1 - o0 - 2 * d1)} 1 ${P(r1, o1 - d1)}Q${P(r1, o1)} ${mix(i1, o1, r1 - c)}L${mix(i1, o1, r0 + c)}Q${P(r0, i1)} ${P(r0, i1 - d0)}`
    + `A${f1(r0)} ${f1(r0)} 0 ${L(i1 - i0 - 2 * d0)} 0 ${P(r0, i0 + d0)}Q${P(r0, i0)} ${mix(i0, o0, r0 + c)}L${mix(i0, o0, r1 - c)}Q${P(r1, o0)} ${P(r1, o0 + d1)}Z`;
}
export function arc(r: number, a0: number, a1: number): string {
  a1 = Math.min(a1, a0 + TAU - 0.001);
  const p = (a: number) => pol(r, a).map(f1).join(" ");
  return `M${p(a0)}A${r} ${r} 0 0 1 ${p((a0 + a1) / 2)}A${r} ${r} 0 0 1 ${p(a1)}`;
}

// ---------------- text ----------------
let measure: CanvasRenderingContext2D | null = null;
export function textW(s: string, font: string): number {
  measure ??= document.createElement("canvas").getContext("2d")!;
  measure.font = font;
  return measure.measureText(s).width;
}
type Width = (s: string) => number;
/** Shorten to fit, with an ellipsis. */
export function cutBy(s: string, max: number, width: Width): string {
  if (width(s) <= max) return s;
  let chars = [...s]; // by character, so an emoji is never cut in half
  while (chars.length > 1 && width(chars.join("") + "…") > max) chars = chars.slice(0, -1);
  return chars.join("").trim() + "…";
}
/** Break a label into at most `n` lines. */
export function wrapBy(s: string, max: number, width: Width, n = 2): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of s.split(/\s+/).filter(Boolean)) {
    const t = cur ? cur + " " + w : w;
    if (!cur || width(t) <= max) cur = t;
    else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  if (out.length > n) out.splice(n - 1, out.length, out.slice(n - 1).join(" "));
  return out.map((l) => cutBy(l, max, width));
}
export const cut = (s: string, max: number, font: string) => cutBy(s, max, (x) => textW(x, font));
export const wrap = (s: string, max: number, font: string, n = 2) => wrapBy(s, max, (x) => textW(x, font), n);
export const lines = (ls: string[], y: number, size: number, lh = 1.18) => ls.map((l, i) => `<tspan x="0" y="${f1(y + i * size * lh)}">${esc(l)}</tspan>`).join("");

// ---------------- icons ----------------
type IconNode = [tag: string, attrs: Record<string, string>][];
const markup = new Map<string, string | null>();
/** The shapes of a lucide icon as SVG markup, or null if there is no such icon. */
export function iconShapes(name: string): string | null {
  let m = markup.get(name);
  if (m === undefined) {
    // the library only exports components; the component hands its shapes to <Icon>, which is where we read them
    const c = (icons as unknown as Record<string, { render?: (p: object, r: null) => { props?: { icon?: { node?: IconNode } } } }>)[name];
    const node = c?.render?.({}, null)?.props?.icon?.node;
    m = Array.isArray(node) ? node.map(([t, a]) => `<${t} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("") : null;
    markup.set(name, m);
  }
  return m;
}
/** An icon centred on 0,0. */
export const iconG = (name: string, size: number, sw = 1.75) =>
  `<g transform="scale(${f1(size / 24)}) translate(-12 -12)" fill="none" stroke="currentColor" stroke-width="${f1((sw * 24) / size)}" stroke-linecap="round" stroke-linejoin="round">${iconShapes(name) ?? iconShapes("Circle")}</g>`;
/** Repeatable "random" numbers from 0 to 1, for things that should look irregular but always the same. */
export const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Points as an SVG path. */
export const poly = (pts: [number, number][]) => `M${pts.map((p) => p.map(f1).join(" ")).join("L")}Z`;
/** The outline around two circles: a shadow, a wall. */
export function hull(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): string {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d <= Math.abs(r1 - r0) + 0.01) { const [x, y, r] = r1 > r0 ? [x1, y1, r1] : [x0, y0, r0]; return `M${f1(x - r)} ${f1(y)}A${f1(r)} ${f1(r)} 0 1 0 ${f1(x + r)} ${f1(y)}A${f1(r)} ${f1(r)} 0 1 0 ${f1(x - r)} ${f1(y)}Z`; }
  const a = Math.atan2(y1 - y0, x1 - x0), b = Math.acos((r0 - r1) / d), P = (x: number, y: number, r: number, q: number) => `${f1(x + r * Math.cos(q))} ${f1(y + r * Math.sin(q))}`;
  return `M${P(x0, y0, r0, a + b)}L${P(x1, y1, r1, a + b)}A${f1(r1)} ${f1(r1)} 0 ${b > Math.PI / 2 ? 1 : 0} 0 ${P(x1, y1, r1, a - b)}L${P(x0, y0, r0, a - b)}A${f1(r0)} ${f1(r0)} 0 ${b < Math.PI / 2 ? 1 : 0} 0 ${P(x0, y0, r0, a + b)}Z`;
}
/** The outline around a handful of points. */
export function wrapPoints(p: [number, number][]): string {
  const s = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (q: [number, number][]) => { const h: [number, number][] = []; for (const x of q) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], x) <= 0) h.pop(); h.push(x); } h.pop(); return h; };
  return poly([...half(s), ...half(s.reverse())]);
}
/** A smooth line through points. `k`: 1 is round, more swings out further. */
export function thru(p: [number, number][], k = 1): string {
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
    d += `C${f1(b[0] + ((c[0] - a[0]) * k) / 6)} ${f1(b[1] + ((c[1] - a[1]) * k) / 6)} ${f1(c[0] - ((e[0] - b[0]) * k) / 6)} ${f1(c[1] - ((e[1] - b[1]) * k) / 6)} ${f1(c[0])} ${f1(c[1])}`;
  }
  return d;
}
