/** Draft: a technical drawing that draws itself and measures you. The angle and distance of the pointer are dimensioned live. */
import type { Look } from "./engine";
import { arc, clamp, ease, el, f1, lerp, angOf, motion, near, pol, prog, sector, set, Spring, TAU } from "./kit";
import { aim, face, own, words } from "./parts";

let uid = 0;
const deg = (a: number) => (a * 360) / TAU;

export const draft: Look = (E) => {
  const { c: o } = E, R0 = 56 * (o.centreSize / 100), RP = R0 + 78 * (o.ringWidth / 100), RS = RP + 64, RD = R0 + 14, id = `draft${uid++}`, FAMILY = E.family("'Share Tech',Consolas,monospace"), at = (r: number, a: number) => pol(r, a).map(f1).join(" ");
  const sc = el("g", {}, E.g), L = Math.ceil(RS) + 8;
  sc.innerHTML = `<defs><pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse"><path class="g1" d="M0 8H40M0 16H40M0 24H40M0 32H40M8 0V40M16 0V40M24 0V40M32 0V40"/><path class="g2" d="M0 0H40M0 0V40"/></pattern><clipPath id="${id}h"><path/></clipPath></defs><circle r="${f1(RS)}" class="pp"/><circle r="${f1(RS)}" fill="url(#${id})"/><path class="cn" d="M${f1(-RS)} 0H${f1(RS)}M0 ${f1(-RS)}V${f1(RS)}"/><g class="geo"><circle r="${f1(RS - 5)}" class="o1" pathLength="1"/><circle r="${f1(RP)}" class="ct"/><circle r="${f1(R0)}" class="o1" pathLength="1"/></g>`
    + `<g clip-path="url(#${id}h)"><g class="ha">${Array.from({ length: Math.ceil((4 * L) / 9) }, (_, i) => `<path d="M${-L + i * 9} ${-L}l${-2 * L} ${2 * L}" pathLength="1"/>`).join("")}</g></g><path class="se"/><g class="is"></g><circle class="de" r="0"/><g class="rd"></g><g class="di"></g><path class="co" d="${Array.from({ length: 14 }, (_, i) => `${i ? "" : `M${at(R0 - 4, 0)}`}A${f1(R0 * 0.23)} ${f1(R0 * 0.23)} 0 0 1 ${at(R0 - 4, (TAU * (i + 1)) / 14)}`).join("")}"/><g class="hb"></g><g class="sm"><rect x="-64" y="-21" width="128" height="42" rx="3"/><text text-anchor="middle" y="10">OPENED</text></g>`;
  const q = <T extends SVGElement>(s: string) => sc.querySelector<T>(s)!, its = q(".is"), outlines = [...sc.querySelectorAll<SVGElement>(".o1")], dim = q(".di"), rad = q(".rd"), hub = q(".hb"), hatch = [...sc.querySelectorAll<SVGElement>(".ha path")], clip = q(`#${id}h path`), cloud = q(".co"), stamp = q(".sm"), detail = q(".de"), edge = q(".se");
  const a = new Spring(0, 900, 60), r = new Spring(100, 900, 60), vis = new Spring(0, 900, 60);
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, fi = 0, errAt = -1e9, from: [number, number] = [0, 0], back = false, rr = 34, strokes: SVGElement[] = [];
  const head = (w: number, turn: number) => `<path class="ah" transform="translate(${at(RD, w)}) rotate(${f1(deg(w) + turn)})" d="M0 0L-9 -2.6V2.6Z"/>`;

  const build = () => {
    const n = E.items.length, before = E.path.map((f, d) => (d ? E.path[d - 1].children! : E.menu).indexOf(f) + 1);
    rr = Math.min(36, RP * Math.sin(Math.PI / Math.max(4, n)) * 0.84);
    its.innerHTML = E.items.map((it, i) => {
      const w = E.ang(i), no = it.kind === "node" ? [...before, E.page * 11 + i + 1].join(".") : "";
      return `<path class="cl" pathLength="1" d="M${at(R0, w)}L${at(RS - 14, w)}"/><g class="it"${own(it)} transform="translate(${at(RP, w)})"><circle r="${f1(rr)}" class="bg"/><circle r="${f1(rr)}" class="ob" pathLength="1"/>${it.folder && o.folderMarks ? `<circle r="${f1(rr + 4)}" class="fo"/>` : ""}${face(E, it, { w: rr * 2 - 12, size: 13, font: FAMILY, icon: 21, sw: 1.35 })}</g><text class="no" text-anchor="middle" transform="translate(${at(RS - 14, w + Math.min(0.17, 1.1 / n))})" y="4">${no}</text>`;
    }).join("");
    strokes = [...its.querySelectorAll<SVGElement>(".ob,.cl")];
    mark(); say();
  };
  const mark = () => {
    [...its.querySelectorAll(".it")].forEach((g, i) => g.classList.toggle("on", i === E.hl));
    edge.style.display = E.hl === null ? "none" : "";
    if (E.hl === null) return;
    const h = Math.PI / Math.max(2, E.items.length), w = E.ang(E.hl), d = sector(R0, RS - 20, w - h, w + h);
    clip.setAttribute("d", d); edge.setAttribute("d", d);
  };
  const say = () => { hub.innerHTML = words(E, { w: R0 * 1.55, size: 16.5, sub: 12.5, font: FAMILY, err: "Revise" }); cloud.style.display = E.err ? "" : "none"; };

  return {
    inner: R0 - 6, extent: RS + 5, closeMs: 110, fireMs: 400,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9; if (E.now() - t < 1000) vis.snap(0); build(); },
    highlight(i, prev) { mark(); say(); if (i !== null && prev === null && vis.x < 0.1) a.snap(E.ang(i)); },
    level(dir, w, t) { lt = t; back = dir === "out"; from = pol(back ? 0 : RP, w); build(); },
    fire(i, t) { fireAt = t; fi = i; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      const k = E.hl === null ? 0 : fireAt ? 1 : E.dwell, out = closing ? ease.io(prog(now, closing, 105)) : fireAt ? ease.io(prog(now, fireAt, 100, 295)) : 0, p = ease.out(prog(now, t0, 120)), A = aim(E, RP);
      sc.setAttribute("opacity", f1(lerp(0.3, 1, p) * (1 - out)));
      sc.setAttribute("transform", `scale(${lerp(0.96, 1, p).toFixed(3)})`);
      const drawn = prog(now, t0, 300), l = prog(now, lt, 260, 60);
      for (const c of outlines) c.style.strokeDashoffset = f1(1 - ease.io(drawn));
      strokes.forEach((c, i) => { c.style.strokeDashoffset = f1(1 - ease.io(clamp(Math.min(drawn, l) * 1.5 - i * 0.02, 0, 1))); });
      vis.to(o.ticks && A && E.hl !== null && !fireAt ? 1 : 0); vis.step(dt);
      if (A) { a.to(near(angOf(A[0], A[1]), a.t)); r.to(clamp(Math.hypot(A[0], A[1]), R0 + 4, RS - 6)); }
      a.step(dt); r.step(dt);
      if (vis.x > 0.02) {
        const w = ((a.x % TAU) + TAU) % TAU, [u, v] = pol(r.x, a.x);
        rad.innerHTML = `<path class="rl" d="M${at(R0 + 1, a.x)}L${f1(u)} ${f1(v)}"/><path class="ch" d="M${f1(u - 9)} ${f1(v)}h18M${f1(u)} ${f1(v - 9)}v18"/>`;
        dim.innerHTML = `${w > 0.02 ? `<path class="dl" d="${arc(+f1(RD), 0, w)}"/>` : ""}<path class="dl" d="M0 ${f1(-R0 - 4)}V${f1(-RD - 8)}"/>${w > 0.3 ? head(0, 180) : ""}${w > 0.12 ? head(w, 0) : ""}${w > 0.5 ? `<g transform="translate(${at(RD, w / 2)})"><rect x="-17" y="-8.5" width="34" height="17"/><text text-anchor="middle" y="4.6">${Math.round(deg(w))}°</text></g>` : ""}`;
      }
      dim.style.opacity = rad.style.opacity = f1(vis.x);
      hatch.forEach((c, i) => { c.style.strokeDashoffset = f1(1 - clamp(k * 1.25 - (i % 8) * 0.03, 0, 1)); });
      const f = prog(now, lt, 230), g = ease.io(f);
      set(detail, { r: f < 1 ? f1(back ? lerp(RS, R0 * 0.7, f) : lerp(rr + 4, RS, g)) : 0, cx: f1(from[0] * (1 - g)), cy: f1(from[1] * (1 - g)) });
      detail.style.opacity = f1(1 - f * f * f);
      stamp.style.display = fireAt ? "" : "none";
      if (fireAt) { const z = prog(now, fireAt, 90); stamp.setAttribute("transform", `translate(${at(RP * 0.62, E.ang(fi))}) rotate(-9) scale(${f1(motion.still ? 1 : lerp(2.1, 1, z * z))})`); stamp.style.opacity = f1(0.25 + 0.75 * z); }
      const e = now - errAt;
      cloud.setAttribute("transform", e < 300 && !motion.still ? `rotate(${f1(Math.sin(e / 18) * 4 * (1 - e / 300))})` : "");
    },
  };
};
