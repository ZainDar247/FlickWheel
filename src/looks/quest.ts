/** Quest: the ring menu as a 16-bit game would do it. Real pixels, steps instead of glides, and a hand that points. */
import type { Look } from "./engine";
import { lamp, showsName, symbol, type RingItem } from "./items";
import { cut, ease, el, esc, f1, iconShapes, lerp, lines, motion, pol, prog, TAU, wrap } from "./kit";
import { pixelColour } from "./palette";

const PX = 2, TILE = 46;
const sprites = new Map<string, string>();
/** A line icon as real pixels on its own 24 × 24 grid: one path of squares, centred on 0,0. */
export function sprite(name: string): string {
  const known = sprites.get(name);
  if (known !== undefined) return known;
  const c = document.createElement("canvas");
  c.width = c.height = 24;
  const x = c.getContext("2d", { willReadFrequently: true })!, root = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${iconShapes(name) ?? iconShapes("Circle")}</svg>`, "image/svg+xml").documentElement;
  x.lineWidth = 2; x.lineCap = x.lineJoin = "round";
  for (const n of root.children) {
    const p = new Path2D(), v = (k: string) => Number(n.getAttribute(k) ?? 0);
    switch (n.tagName) {
      case "path": p.addPath(new Path2D(n.getAttribute("d") ?? "")); break;
      case "circle": p.arc(v("cx"), v("cy"), v("r"), 0, TAU); break;
      case "ellipse": p.ellipse(v("cx"), v("cy"), v("rx"), v("ry"), 0, 0, TAU); break;
      case "rect": p.roundRect(v("x"), v("y"), v("width"), v("height"), v("rx")); break;
      case "line": p.moveTo(v("x1"), v("y1")); p.lineTo(v("x2"), v("y2")); break;
      case "polyline": case "polygon": {
        const q = (n.getAttribute("points") ?? "").trim().split(/[\s,]+/).map(Number);
        for (let i = 0; i < q.length; i += 2) if (i) p.lineTo(q[i], q[i + 1]); else p.moveTo(q[i], q[i + 1]);
        if (n.tagName === "polygon") p.closePath();
      }
    }
    x.stroke(p);
  }
  const d = x.getImageData(0, 0, 24, 24).data, solid = (a: number, b: number) => d[(b * 24 + a) * 4 + 3] > 118;
  let o = "";
  for (let b = 0; b < 24; b++) for (let a = 0; a < 24; a++) if (solid(a, b)) { let w = 1; while (a + w < 24 && solid(a + w, b)) w++; o += `M${(a - 12) * PX} ${(b - 12) * PX}h${w * PX}v${PX}h${-w * PX}z`; a += w - 1; }
  sprites.set(name, o);
  return o;
}
/** A box with stepped corners. */
const box = (x: number, y: number, w: number, h: number) => { const s = PX; return `M${x + 2 * s} ${y}H${x + w - 2 * s}v${s}h${s}v${s}h${s}V${y + h - 2 * s}h${-s}v${s}h${-s}v${s}H${x + 2 * s}v${-s}h${-s}v${-s}h${-s}V${y + 2 * s}h${s}v${-s}h${s}z`; };
const HAND = ["....11......", "...1221.....", "...1221.....", "...1221.....", "...1221111..", "...12212211.", ".11122222221", "122122222221", ".12222222221", "..1222222221", "...122222221", "....1222221.", "....1111111."];
const hand = (v: string) => HAND.map((r, y) => [...r].map((c, x) => (c === v ? `M${x * PX} ${y * PX}h${PX}v${PX}h${-PX}z` : "")).join("")).join("");
const snap = (v: number) => Math.round(v / PX) * PX;

export const quest: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, wide = o.ringWidth / 100, is = o.iconSize / 100, ts = o.textSize / 100, ct = o.centreText / 100, T = snap(TILE * is);
  const FAMILY = E.family("Jersey,Consolas,monospace"), NAME = `${o.weight} ${19 * ts}px ${FAMILY}`, W = snap(188 * cs), H = snap(80 * Math.max(0.8, Math.min(1.25, cs)));
  const sc = el("g", { class: "g" }, E.g), win = el("g", { class: "g-w" }, sc), tiles = el("g", {}, sc), pointer = el("g", { class: "g-h" }, sc), extra = el("g", { class: "g-s" }, sc);
  win.innerHTML = [["a", 0], ["b", 4], ["c", 8]].map(([k, d]) => `<path class="${k}" d="${box(-W / 2 + +d, -H / 2 + +d, W - 2 * +d, H - 2 * +d)}"/>`).join("") + `<text class="n" text-anchor="middle" y="${f1(-4 * ct)}"></text><text class="d" text-anchor="middle"></text>`;
  pointer.innerHTML = `<path class="h1" d="${hand("1")}"/><path class="h2" d="${hand("2")}"/>`;
  const [big, small] = win.querySelectorAll("text");
  let t0 = 0, lt = -1e9, chosenAt = 0, closing = 0, fireAt = 0, fi = 0, errAt = -1e9, turn = 1, msg = ["", ""], msgAt = 0, drawn = "", boxes: SVGGElement[] = [], names: (SVGGElement | undefined)[] = [], text = "";
  const R = () => snap((E.items.length > 9 ? 156 : 146) * (0.45 + 0.55 * wide) + (W - 188) / 2);

  const face = (it: RingItem) => {
    const d = it.display ?? "icon+text";
    if (!d.startsWith("image") && (d.startsWith("icon") || it.kind !== "node") && it.icon && iconShapes(it.icon)) { const s = sprite(it.icon); return `<g transform="scale(${f1(T / TILE)})"><path class="ss" transform="translate(${PX} ${PX})" d="${s}"/><path class="s" d="${s}"/></g>${lamp(it, T * 0.44, -T * 0.44, 8)}`; }
    return `<g class="s px">${symbol(it, T * 0.62, 2, E.images, true)}</g>`;
  };
  const build = () => {
    const n = E.items.length, a = -T / 2, b = T / 2;
    tiles.innerHTML = E.items.map((it) => `<g class="g-t" style="--c:${esc(it.color ?? (it.node ? pixelColour(E.menu, it.node.id) : "#6b6f80"))}"><path class="o" d="${box(a - 4, a - 4, T + 8, T + 8)}"/><path class="f" d="${box(a, a, T, T)}"/><path class="hi" d="M${a + 4} ${a}H${b - 4}v${PX}H${a + 4}zM${a} ${a + 4}V${b - 4}h${PX}V${a + 4}z"/><path class="lo" d="M${a + 4} ${b}H${b - 4}v${-PX}H${a + 4}zM${b} ${a + 4}V${b - 4}h${-PX}V${a + 4}z"/>${face(it)}${it.folder && o.folderMarks ? `<path class="ch" d="M${b - 12} ${b - 4}h12v4h-2v2h-2v2h-2v2h-2v-2h-2v-2h-2v-2h-2z"/>` : ""}</g>`).join("")
      + E.items.map((it) => `<g class="g-n">${n < 10 && showsName(it) ? `<text text-anchor="middle">${esc(cut(it.label, 96 * Math.max(1, wide), NAME))}</text>` : ""}</g>`).join("");
    boxes = [...tiles.querySelectorAll<SVGGElement>(".g-t")]; names = [...tiles.querySelectorAll<SVGGElement>(".g-n")];
    mark(); say();
  };
  const mark = () => boxes.forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const say = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    msg = E.err ? ["Missed!", E.err] : it ? [it.label, o.details ? it.sub : ""] : E.folder ? [E.folder.label ?? E.folder.id, E.folder.children!.length ? "Click to go back" : "The chest is empty"] : E.items[0]?.kind === "add" ? ["Empty bag", "Add your first item"] : ["Choose!", "Esc runs away"];
    msgAt = E.now(); text = "";
    win.classList.toggle("er", !!E.err);
  };
  const quiet = () => motion.still || E.embed;
  const at = (i: number, now: number): [number, number] => {
    const k = Math.round(ease.out(prog(now, Math.max(t0, lt), 190)) * 8) / 8, out = closing ? Math.round(prog(now, closing, 110) * 5) / 5 : 0;
    return pol(lerp(R() * 0.35, R(), k) * (1 - out * 0.7), E.ang(i) + turn * (1 - k) * 1.7 - out * 1.2);
  };

  return {
    inner: 44 * cs, get extent() { return R() + T / 2 + 24 * ts; }, closeMs: 120, fireMs: 320,
    open(t) { t0 = t; lt = -1e9; turn = 1; closing = fireAt = 0; errAt = -1e9; drawn = "?"; build(); },
    highlight() { mark(); say(); chosenAt = E.now(); },
    level(dir, _, t) { lt = t; turn = dir === "out" ? -1 : 1; build(); },
    fire(i, t) { fireAt = t; fi = i; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now) {
      sc.style.opacity = (closing && prog(now, closing, 110) >= 0.95) || (fireAt && prog(now, fireAt, 300) >= 1) ? "0" : "1";
      const beat = fireAt ? Math.floor((now - fireAt) / 40) : 0, late = now - Math.max(t0, lt) > 90 || quiet();
      boxes.forEach((g, i) => {
        const [x, y] = at(i, now), on = i === E.hl, hop = on && !fireAt && !quiet() ? [0, 2, 4, 6, 4, 2, 0, 0][Math.floor(Math.max(0, now - chosenAt) / 55) % 8] : 0, hit = on && now - errAt < 350 && !motion.still ? (Math.floor((now - errAt) / 45) % 2 ? 6 : -6) : 0;
        g.setAttribute("transform", `translate(${snap(x + hit)} ${snap(y - hop)})`);
        g.classList.toggle("fl", !!fireAt && i === fi && beat % 2 === 0);
        g.style.opacity = fireAt && i !== fi && beat > 1 ? "0" : "1";
        const n = names[i]!;
        n.setAttribute("transform", `translate(${snap(x)} ${snap(y + T / 2 + 17 * ts)})`);
        n.style.opacity = late && !(fireAt && beat > 1) ? "1" : "0";
      });
      const typed = quiet() ? 999 : Math.floor((now - msgAt) / 9) + 2, head = [...cut(msg[0], W - 24, `600 ${28 * ct}px ${FAMILY}`)].slice(0, typed).join("");
      if (head + msg[1] !== text) {
        text = head + msg[1];
        big.textContent = head;
        const ls = wrap(msg[1], W - 24, `400 ${19 * ct}px ${FAMILY}`, 2);
        small.innerHTML = lines(ls, (ls.length > 1 ? 13 : 19) * ct, 19 * ct, 0.84);
      }
      win.style.opacity = fireAt && beat > 5 ? "0" : "1";
      let more = "";
      if (E.hl !== null && E.hl < boxes.length && !fireAt) {
        const [x, y] = at(E.hl, now), d = Math.round(E.dwell * 10);
        pointer.style.display = "";
        pointer.setAttribute("transform", `translate(${snap(x + 8)} ${snap(y + 10 + (quiet() || Math.floor(now / 90) % 4 < 2 ? 0 : 2))})`);
        if (d > 0) more = `<path class="e0" d="M${snap(x - 24)} ${snap(y - T / 2 - 15)}h48v8h-48z"/><path class="e1" d="M${snap(x - 22)} ${snap(y - T / 2 - 13)}h${f1(d * 4.4)}v4h${f1(-d * 4.4)}z"/>`;
      } else {
        pointer.style.display = "none";
        if (fireAt) { const [x, y] = at(fi, now), k = Math.floor(prog(now, fireAt, 280) * 6), s = k > 4 ? 2 : k > 2 ? 4 : 6; more = Array.from({ length: 8 }, (_, j) => { const [a, b] = pol(26 + k * 8, (TAU * j) / 8 + 0.2); return `<path class="st" d="M${snap(x + a)} ${snap(y + b) - s}h2v${s}h${s}v2h${-s}v${s}h-2v${-s}h${-s}v-2h${s}z"/>`; }).join(""); }
      }
      if (drawn !== more) extra.innerHTML = drawn = more;
    },
  };
};
