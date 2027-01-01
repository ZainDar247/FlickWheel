/** Headline: the middle does the talking. One word, as big as it can be, in the colour of the thing you point at. */
import type { NodeT } from "../lib/types";
import type { Look } from "./engine";
import { symbol, type RingItem } from "./items";
import { arc, clamp, ease, el, esc, f1, lerp, lines, pol, prog, set, Spring, TAU, motion, wrap, cutBy } from "./kit";
import { colourOf, inkOn, plain } from "./palette";

const NARROW = 62, WIDE = 125;
let uid = 0;

// width of a word at 100 px, at the narrowest and the widest setting of the typeface
const widths = new Map<string, [number, number]>();
function measure(s: string, family: string): [number, number] {
  let w = widths.get(family + s);
  if (!w) {
    const v = document.body.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "svg"));
    v.style.cssText = "position:absolute;visibility:hidden";
    const t = el("text", {}, v);
    t.textContent = s;
    const m = (x: number) => { t.style.cssText = `font:800 100px ${family};font-stretch:${x}%`; return t.getComputedTextLength(); };
    w = [m(NARROW), m(WIDE)];
    v.remove();
    if (document.fonts.check("800 100px Archivo")) widths.set(family + s, w); // don't remember what a stand-in font measured
  }
  return w;
}
/** Size and stretch that make a word fill `W`. */
function fit(s: string, W: number, max: number, family: string) {
  const [a, b] = measure(s, family), size = Math.min(max, (W * 100) / a), need = (W * 100) / size;
  return { s, size, w: clamp(NARROW + ((WIDE - NARROW) * (need - a)) / Math.max(1, b - a), NARROW, WIDE) };
}

export const headline: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, ct = o.centreText / 100, FAMILY = E.family("Archivo,'Segoe UI',sans-serif"), FONT = `600 ${13 * ct}px ${FAMILY}`;
  const R = 116 * cs, CHIP = 21 * (o.iconSize / 100), RO = R + Math.max(34 * (o.ringWidth / 100), CHIP + 11);
  const id = `headline${uid++}`, wd = new Spring(1, 900, 46), rs = new Spring(0, 1300, 60);
  const sc = el("g", {}, E.g), disc = el("g", { class: "h-disc" }, sc);
  disc.innerHTML = `<clipPath id="${id}"><circle r="${R}"/></clipPath><circle class="h-back" r="${R + 8}"/>`;
  const base = el("circle", { r: R }, disc), flood = el("circle", {}, el("g", { "clip-path": `url(#${id})` }, disc));
  const word = el("g", {}, disc), rim = el("path", { class: "h-rim" }, disc), chips = el("g", {}, sc);
  let t0 = 0, lt = 0, closing = 0, fireAt = 0, errAt = -1e9, from: [number, number] = [0, 0], cur: [string, string] = ["", ""], start = 0, reach = 0, push: Spring[] = [], chipR = CHIP;
  let big: SVGTextElement[] = [], stretch: number[] = [];

  const paper = (): [string, string] => {
    const [bg, ink] = E.mode === "light" ? ["#fbf8f1", "#141210"] : ["#141210", "#fbf8f1"];
    return [o.centre ?? o.ring ?? bg, o.text ?? (o.centre || o.ring ? inkOn(plain(o.centre ?? o.ring!)) : ink)];
  };
  const own = (n: NodeT): [string, string] => (n.color && CSS.supports("color", n.color) ? [n.color, inkOn(plain(n.color))] : o.accent ? [o.accent, inkOn(plain(o.accent))] : colourOf(E.menu, n.id));
  const colour = (it?: RingItem): [string, string] => (it?.node ? own(it.node) : paper());
  const resting = () => (E.folder ? own(E.folder) : paper());

  /** Colour floods in from the side that was pointed at. */
  const paint = (c: [string, string], a: number | null) => {
    if (cur[0] === c[0]) return;
    base.setAttribute("fill", cur[0]);
    cur = c;
    flood.setAttribute("fill", c[0]);
    from = a === null ? [0, 0] : pol(R, a);
    start = E.now(); reach = a === null ? R : R * 2.02;
  };
  const type = (text: string, detail: string, ink: string) => {
    // two words on two lines when one line would be tiny; a word that is still too long is shortened
    const sp = text.length > 9 ? text.indexOf(" ") : -1, two = sp > 0, W = (two ? 158 : 184) * cs, max = (two ? 46 : 62) * cs * ct;
    const ws = (two ? [text.slice(0, sp), text.slice(sp + 1)] : [text]).map((w) => cutBy(w, (W * 100) / 24, (x) => measure(x, FAMILY)[0]));
    const ls = ws.map((w) => fit(w, W * Math.min(1, ct), max, FAMILY)), det = o.details ? wrap(detail, 150 * cs, FONT, 2) : [];
    let y = -(ls.reduce((s, l) => s + l.size * 0.8, 0) + (ls.length - 1) * 5) / 2 - (det[0] ? 9 : 0);
    word.innerHTML = ls.map((l) => { y += l.size * 0.8; const r = `<text class="h-w" text-anchor="middle" y="${f1(y)}" fill="${ink}" style="font-size:${f1(l.size)}px">${esc(l.s)}</text>`; y += 5; return r; }).join("")
      + `<text class="h-s" text-anchor="middle" fill="${ink}">${lines(det, y + (/[gjpqy]/.test(ws[ws.length - 1] ?? "") ? 9 : 4) + 13 * ct, 13 * ct)}</text>`;
    big = [...word.querySelectorAll<SVGTextElement>(".h-w")];
    stretch = ls.map((l) => l.w);
    wd.snap(0).to(1);
  };
  const say = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    if (E.err) return type("Didn’t open", E.err, cur[1]);
    if (it) {
      const k = it.folder ? it.node!.children! : null;
      return type(it.label, k?.length ? k.slice(0, 2).map((c) => c.label ?? c.id).join(", ") + (k.length > 2 ? ` and ${k.length - 2} more` : "") : it.sub, colour(it)[1]);
    }
    if (E.folder) return type(E.folder.label ?? E.folder.id, E.folder.children!.length ? "Click here to go back" : "Nothing in it yet", cur[1]);
    const d = new Date();
    if (o.idle === "nothing") { word.innerHTML = ""; big = []; return; }
    if (o.idle === "date") return type(String(d.getDate()), `${d.toLocaleDateString(undefined, { weekday: "long" })}, ${d.toLocaleDateString(undefined, { month: "long" })}`, cur[1]);
    type(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, "Point at something", cur[1]);
  };
  const mark = () => [...chips.children].forEach((c, i) => c.classList.toggle("on", i === E.hl));
  const build = () => {
    chipR = Math.min(CHIP, (TAU * RO) / E.items.length / 2 - 3);
    chips.innerHTML = E.items.map((it) => { const [c, i] = colour(it); return `<g class="h-c" style="--c:${esc(c)};--i:${i}"><circle class="o" r="${f1(chipR + 2.5)}"/><circle class="b" r="${f1(chipR)}"/>${it.folder && o.folderMarks ? `<circle class="fd" r="${f1(chipR - 3)}"/>` : ""}${symbol(it, chipR * 0.98, 2 * (o.iconStroke / 100), E.images, true)}</g>`; }).join("");
    push = E.items.map(() => new Spring(0, 1300, 50));
    mark();
  };

  return {
    inner: 44 * cs, extent: RO + CHIP + 11, closeMs: 110, fireMs: 260,
    open(t) { t0 = lt = t; closing = fireAt = 0; errAt = -1e9; cur = resting(); base.setAttribute("fill", cur[0]); flood.setAttribute("fill", cur[0]); start = 0; reach = R; from = [0, 0]; build(); say(); },
    highlight(i) { mark(); paint(i === null ? resting() : colour(E.items[i]), i === null ? null : E.ang(i)); rs.snap(0).to(1); say(); },
    level(dir, a, t) { lt = t; build(); paint(resting(), dir === "in" ? a : null); say(); },
    fire(_, t) { fireAt = t; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      const p = ease.out5(prog(now, t0, 150)), l = ease.out5(prog(now, lt, 170));
      const out = closing ? ease.io(prog(now, closing, 100)) : fireAt ? ease.io(prog(now, fireAt, 110, 140)) : 0;
      wd.step(dt); rs.step(dt);
      const bump = fireAt && !motion.still ? 0.05 * Math.sin(prog(now, fireAt, 140) * Math.PI) : 0;
      sc.setAttribute("transform", `scale(${(lerp(0.9, 1, p) * (1 - 0.06 * out) + bump).toFixed(3)})`);
      sc.setAttribute("opacity", f1((1 - out) * lerp(0.5, 1, p)));
      const f = ease.out(prog(now, start, 110));
      set(flood, { cx: f1(from[0]), cy: f1(from[1]), r: f1(reach * f) });
      if (f >= 1) base.setAttribute("fill", cur[0]);
      big.forEach((t, i) => { t.style.fontStretch = lerp(NARROW, stretch[i], clamp(wd.x, 0, 1)).toFixed(1) + "%"; });
      const shake = now - errAt < 300 && !motion.still ? Math.sin((now - errAt) / 22) * 6 * (1 - (now - errAt) / 300) : 0;
      word.setAttribute("transform", `translate(${f1(shake)} 0)`);
      [...chips.children].forEach((c, i) => {
        const s = push[i].to(i === E.hl ? 1 : 0);
        s.step(dt);
        const [x, y] = pol(lerp(R - 6, RO, l) + 5 * s.x, E.ang(i));
        c.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) scale(${(1 + 0.2 * s.x * Math.min(1, CHIP / chipR)).toFixed(3)})`);
      });
      // a band of the same colour closes around the disc while you rest
      const half = E.hl === null ? 0 : lerp(Math.min(0.3, TAU / E.items.length / 2) * clamp(rs.x, 0, 1.1), Math.PI, fireAt ? 1 : E.dwell);
      rim.setAttribute("d", half > 0.01 ? arc(R + 4, E.ang(E.hl!) - half, E.ang(E.hl!) + half) : "");
      rim.style.stroke = cur[0];
    },
  };
};
