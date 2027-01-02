/** Patch: a synthesizer panel. A springy cable plugs into whatever you point at, and current runs through it until it opens. */
import type { Look } from "./engine";
import type { RingItem } from "./items";
import { arc, clamp, ease, el, esc, f1, lerp, motion, near, pol, poly, prog, rnd, Spring, TAU, thru } from "./kit";
import { face, words } from "./parts";
import { WIRES, wireOf } from "./palette";

let uid = 0;
const N = 13; // points of the cable
export const jack = (r: number) => `<path class="nu" d="${poly(Array.from({ length: 6 }, (_, j) => pol(r, (TAU * j) / 6)))}"/><circle r="${f1(r * 0.66)}" class="ba"/><circle r="${f1(r * 0.4)}" class="ho"/>`;

export const patch: Look = (E) => {
  const { c: o } = E, wide = o.ringWidth / 100, R0 = 62 * (o.centreSize / 100), RJ = R0 + 39 * wide, RL = RJ + 24 + 31 * wide, RS = RL + 40, id = `patch${uid++}`, FAMILY = E.family("B612,'Segoe UI',sans-serif"), thick = o.line / 100;
  const sc = el("g", {}, E.g);
  sc.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" class="f0"/><stop offset="1" class="f1"/></linearGradient><clipPath id="${id}s"><circle r="${f1(R0 - 11)}"/></clipPath></defs><g class="tl"></g><g class="pl"><circle r="${f1(RS)}" cy="4" class="un"/><circle r="${f1(RS)}" fill="url(#${id})"/><circle r="${f1(RS - 3)}" class="rm"/><g class="sc"></g><circle r="${f1(RJ - 19)}" class="tr"/><g class="is"></g>`
    + `<g class="cb"><path class="cs"/><path class="cc"/><path class="cx"/><path class="cu"/><g class="pg"><circle r="11" class="p0"/><circle r="6.5" class="p1"/></g></g><circle r="${f1(R0)}" class="bz"/><g transform="translate(0 ${f1(R0 + 4)})">${jack(9)}</g><circle r="${f1(R0 - 8)}" class="sb"/><g clip-path="url(#${id}s)"><path class="gr" d="M-90 14H90M-90 27H90M-90 40H90M-36 0V90M-18 0V90M0 0V90M18 0V90M36 0V90"/><path class="wv"/></g><g class="tx" transform="translate(0 ${o.lamps ? -9 : 0})"></g></g>`;
  const q = <T extends SVGElement>(s: string) => sc.querySelector<T>(s)!, plate = q(".pl"), its = q(".is"), tails = q(".tl"), screws = q(".sc"), cable = [".cs", ".cc", ".cx", ".cu"].map((s) => q(s)), plug = q(".pg"), wave = q(".wv"), text = q(".tx");
  const amp = new Spring(0.15, 120, 14), pts = Array.from({ length: N }, (_, i) => { const m = Math.sin((i / (N - 1)) * Math.PI), s = () => new Spring(0, 620 - 300 * m, 30 - 11 * m); return [s(), s()]; });
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, colour = WIRES[0], turn = 1, rings: Element[] = [];
  const hue = (it: RingItem | undefined) => it?.color ?? o.accent ?? (it?.node ? wireOf(E.menu, it.node.id) : WIRES[1]);

  const build = () => {
    const n = E.items.length, w = Math.min(80, 2 * RL * Math.sin(Math.PI / Math.max(3, n)) - 8);
    its.innerHTML = E.items.map((it, i) => {
      const a = E.ang(i), at = (r: number) => pol(r, a).map(f1).join(" ");
      return `<g class="it" style="--c:${esc(hue(it))}"><path class="ln" d="M${at(RJ + 18)}L${at(RJ + 24)}"/><g transform="translate(${at(RJ)})">${it.folder && o.folderMarks ? `<rect x="-19" y="-15.5" width="38" height="31" rx="5" class="bu" transform="rotate(${f1((a * 360) / TAU)})"/>` : ""}${jack(14)}<circle r="18" class="lr"/><path class="lp"/></g><g class="lb" transform="translate(${at(RL)})">${face(E, it, { w, size: 12, font: FAMILY, icon: 23, sw: 1.8, n: 1 })}</g></g>`;
    }).join("");
    rings = [...its.querySelectorAll(".lp")];
    screws.innerHTML = [0.5, 2.5, 4.5, 6.5].map((s) => `<g transform="translate(${pol(RS - 12, ((s + (n === 8 ? 0 : 0.5)) * TAU) / 8 + E.turned).map(f1).join(" ")}) rotate(${s * 50})"><circle r="5" class="sw"/><path d="M-3.4 0H3.4" class="st"/></g>`).join("");
    // the cables that led here hang over the edge
    tails.innerHTML = E.path.map((f, d) => { const a = -0.5 - d * 0.22, [x, y] = pol(RS - 12, a), [u, v] = pol(RS + 26, a); return `<path d="M${f1(x)} ${f1(y)}Q${f1(u)} ${f1(v)} ${f1(u - 16)} ${f1(v + 40)}" style="stroke:${esc(f.color && CSS.supports("color", f.color) ? f.color : o.accent ?? wireOf(E.menu, f.id))}"/>`; }).join("");
    mark(); say();
  };
  const mark = () => [...its.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const say = () => {
    const w = (R0 - 14) * 1.85;
    text.innerHTML = E.hl === null && !E.folder && !E.err ? `<text class="h1" text-anchor="middle" y="2">${E.items[0]?.kind === "add" ? "Empty" : "Ready"}</text>` : words(E, { w, size: 15, sub: 10.5, font: FAMILY, err: "No signal", empty: "Empty module" });
  };
  /** Where point `i` of the cable wants to be: round the screen and into the jack, or hanging loose. */
  const goal = (i: number): [number, number] => {
    const t = i / (N - 1);
    if (E.hl === null) return [8 + 44 * Math.sin(t * 2.1), R0 + 4 + 28 * Math.sin(t * Math.PI * 0.8)];
    const r = lerp(R0 + 4, R0 + 12, Math.min(1, t * 5)) + (RJ - R0 - 12) * Math.pow(t, 7), [x, y] = pol(r, lerp(Math.PI, near(E.ang(E.hl), Math.PI), Math.pow(t, 0.92)));
    return [x, y + 4 * Math.sin(t * Math.PI)];
  };
  const jump = () => pts.forEach(([x, y], i) => { const g = goal(i); x.snap(g[0]); y.snap(g[1]); });

  return {
    inner: R0 - 5, extent: RS + 4, closeMs: 110, fireMs: 300,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9; build(); if (E.hl === null) jump(); },
    highlight(i, prev) { if (i !== null) { colour = hue(E.items[i]); amp.v += motion.still ? 0 : 4; if (E.embed && prev === null && E.source === "keys") jump(); } mark(); say(); },
    level(dir, _, t) { lt = t; turn = dir === "out" ? -1 : 1; build(); },
    fire(_, t) { fireAt = t; },
    close(t) { closing = t; },
    error() { errAt = E.now(); if (!motion.still) amp.v += 20; say(); },
    frame(now, dt) {
      const k = E.hl === null ? 0 : fireAt ? 1 : E.dwell, out = closing ? ease.io(prog(now, closing, 105)) : fireAt ? ease.io(prog(now, fireAt, 110, 185)) : 0, p = ease.out5(prog(now, t0, 150)), f = prog(now, lt, 210), sx = f >= 1 ? 1 : Math.abs(Math.cos(Math.PI * (f < 0.5 ? f : 1 - f)));
      sc.setAttribute("opacity", f1(lerp(0.3, 1, p) * (1 - out)));
      sc.setAttribute("transform", `scale(${lerp(0.94, 1, p).toFixed(3)})`);
      plate.setAttribute("transform", f < 1 ? `scale(${Math.max(0.04, sx).toFixed(3)} 1) skewY(${f1(turn * (1 - sx) * 6)})` : "");
      const P = pts.map(([x, y], i): [number, number] => { const g = goal(i); x.to(g[0]); y.to(g[1]); x.step(dt); y.step(dt); return [x.x, y.x]; }), d = thru(P, 1.6), c = E.hl === null ? "var(--idle)" : colour, end = P[N - 1];
      for (const w of cable) w.setAttribute("d", d);
      cable[1].style.stroke = cable[2].style.stroke = plug.style.color = wave.style.stroke = c;
      plug.setAttribute("transform", `translate(${f1(end[0])} ${f1(end[1])}) scale(${f1(0.7 + 0.3 * Math.min(1.6, thick))})`);
      cable[3].style.opacity = f1(k > 0 ? 0.35 + 0.65 * k : 0);
      cable[3].style.strokeDashoffset = f1(motion.still ? 0 : -now / (fireAt ? 3 : 9));
      rings.forEach((r, i) => r.setAttribute("d", i === E.hl && k > 0 ? arc(18, 0, Math.max(0.01, k * TAU)) : ""));
      amp.to(E.hl === null ? 0.12 : 0.3 + k * 0.9); amp.step(dt);
      if (o.lamps) {
        const noise = now - errAt < 500 && !motion.still, t = motion.still ? 0 : now / 110, a = clamp(amp.x, -1.3, 1.3) * 8, y0 = (R0 - 8) * 0.52;
        let w = "";
        for (let x = -R0; x <= R0; x += 3) w += `${w ? "L" : "M"}${f1(x)} ${f1(y0 + a * (noise ? (rnd(x + Math.floor(now / 40)) - 0.5) * 2 : Math.sin(x / (9 - k * 4) + t) * Math.cos(x / 40)))}`;
        wave.setAttribute("d", w);
      }
    },
  };
};
