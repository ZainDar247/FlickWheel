/** Pond: lily pads on still water. A koi swims to what you point at, and the lotus under it opens while you wait. */
import type { Look } from "./engine";
import { ease, el, f1, lerp, motion, pol, prog, rnd, set, Spring, TAU } from "./kit";
import { Koi, padPath, petal, veins } from "./koi";
import { face, own, words } from "./parts";

let uid = 0;
const STONE = "M-47 8C-50 -24 -24 -48 6 -48S52 -22 50 8S22 49 -6 48S-45 34 -47 8Z";
interface Ripple { x: number; y: number; size: number; t: number }

export const pond: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, RP = 47 * cs + 87 * (o.ringWidth / 100), RS = RP + 64, id = `pond${uid++}`, FAMILY = E.family("Kaisei,Georgia,serif");
  const sc = el("g", {}, E.g);
  sc.innerHTML = `<defs><radialGradient id="${id}" cx=".4" cy=".34"><stop offset="0" class="w0"/><stop offset="1" class="w1"/></radialGradient><clipPath id="${id}c"><circle r="${f1(RS)}"/></clipPath></defs><circle r="${f1(RS + 2)}" class="bk"/><g clip-path="url(#${id}c)"><circle r="${f1(RS)}" fill="url(#${id})"/><g class="cau" transform="scale(${f1(RS / 198)})">${Array.from({ length: 9 }, (_, i) => `<path d="M${f1(-190 + rnd(i) * 300)} ${f1(-170 + i * 42)}q20 -9 42 0t46 2"/>`).join("")}</g><g class="k k3"></g><g class="k"></g><g class="rp">${"<circle/>".repeat(9)}</g></g><g class="fw">${Array.from({ length: 17 }, (_, i) => `<path class="${i < 9 ? "q0" : "q1"}"/>`).join("")}</g><g class="pds"></g><g class="hu"><g transform="scale(${cs})"><path class="hs" d="${STONE}" transform="translate(2 6)"/><path class="hf" d="${STONE}"/></g><g class="t"></g></g>`;
  const q = <T extends SVGElement>(s: string) => sc.querySelector<T>(s)!, circles = [...sc.querySelectorAll<SVGElement>(".rp circle")], pads = q<SVGGElement>(".pds"), flower = q<SVGGElement>(".fw"), petals = [...flower.children] as SVGElement[], text = q(".t"), ks = sc.querySelectorAll<SVGGElement>(".k");
  const shade = o.ticks ? new Koi(-80, 40, 44, []).mount(ks[0]) : null, koi = o.ticks ? new Koi(60, 80, 64).mount(ks[1]) : null, bloom = new Spring(0, 260, 22);
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, pr = 42, rs: Ripple[] = [], last = [0, 0], dir = 1, on: number | null = null;
  const splash = (x: number, y: number, size: number, t = E.now()) => { if (o.line) rs = [...rs, { x, y, size, t }].slice(-circles.length); };

  const build = () => {
    const n = E.items.length;
    pr = Math.min(43, RP * Math.sin(Math.PI / Math.max(4, n)) * 0.88);
    pads.innerHTML = E.items.map((it, i) => {
      const a = rnd(i * 5 + E.path.length) * TAU, d = padPath(pr, a);
      return `<g class="pa"${own(it)}><path class="ps" d="${d}" transform="translate(3 6)"/><path class="pf" d="${d}"/><path class="pv" d="${veins(pr, a)}"/>${it.folder && o.folderMarks ? [-1, 0, 1].map((j) => `<path class="bd" d="${petal(15, 4.5)}" transform="translate(${f1(pr * 0.68)} ${f1(-pr * 0.62)}) rotate(${j * 30}) translate(0 5)"/>`).join("") : ""}${face(E, it, { w: pr * 2 - 12, size: 12.5, font: FAMILY, icon: 21, sw: 1.8 })}</g>`;
    }).join("");
    mark(); say();
  };
  const mark = () => [...pads.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const say = () => { text.innerHTML = words(E, { w: 82 * cs, size: 15, sub: 11.5, font: FAMILY, err: "It sank" }); };

  return {
    inner: 50 * cs, extent: RS + 4, closeMs: 140, fireMs: 380,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9; if (E.now() - t < 1000) { rs = []; on = null; bloom.snap(0); splash(0, 0, 2, t); } build(); },
    highlight(i) { mark(); say(); if (i !== null) { on = i; const [x, y] = pol(RP, E.ang(i)); splash(x, y, 1); } },
    level(d, a, t) { lt = t; dir = d === "out" ? -1 : 1; on = null; bloom.snap(0); const [x, y] = pol(d === "out" ? 0 : RP, a); splash(x, y, 2.4); build(); },
    fire(i, t) { fireAt = t; const [x, y] = pol(RP, E.ang(i)); for (const d of [0, 70, 150]) splash(x, y, 2.2, t + d); },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      const k = E.hl === null ? 0 : fireAt ? 1 : E.dwell, out = closing ? ease.io(prog(now, closing, 130)) : fireAt ? ease.io(prog(now, fireAt, 120, 255)) : 0, p = ease.out5(prog(now, t0, 190)), live = motion.still ? 0 : 1, s = now / 1000;
      sc.setAttribute("opacity", f1(lerp(0.3, 1, p) * (1 - out)));
      sc.setAttribute("transform", `scale(${(lerp(0.92, 1, p) * (1 - 0.03 * out)).toFixed(3)})`);
      if (live && E.source === "pointer" && Math.hypot(E.dx - last[0], E.dy - last[1]) > 38) { last = [E.dx, E.dy]; if (Math.hypot(E.dx, E.dy) < RS) splash(E.dx, E.dy, 0.55); }
      circles.forEach((c, i) => {
        const r = rs[i], z = r ? (now - r.t) / (620 + r.size * 260) : 1;
        if (!r || z >= 1 || z < 0 || !live) { c.style.opacity = "0"; return; }
        set(c, { cx: f1(r.x), cy: f1(r.y), r: f1(8 + ease.out(z) * 74 * r.size) });
        c.style.opacity = f1((1 - z) * 0.75);
      });
      if (koi && shade) {
        const a = E.hl === null ? 0 : E.ang(E.hl), b = pol(RP, a), r = pol(pr * 0.95, s * 2.4), to = E.hl === null ? pol(RP * 0.66, s * 0.55) : [b[0] + r[0], b[1] + r[1]], far = pol(RP * 0.8, 2 - s * 0.4);
        if (live) { koi.step(dt, to[0], to[1]); shade.step(dt, far[0], far[1]); }
        koi.draw(); shade.draw();
      }
      const g = ease.out(prog(now, Math.max(lt, t0), 240)), e = now - errAt;
      ([...pads.children] as SVGElement[]).forEach((c, i) => {
        const b = pol(lerp(lt > 0 && dir < 0 ? RP * 1.3 : RP * 0.7, RP, g), E.ang(i) + (1 - g) * 0.35), hot = i === E.hl;
        let [x, y] = b;
        if (live) {
          x += Math.sin(s * 0.9 + i * 2.1) * 1.6; y += Math.cos(s * 0.8 + i * 1.3) * 1.6;
          // a ripple lifts every leaf it passes
          for (const w of rs) { const d = Math.hypot(b[0] - w.x, b[1] - w.y), z = Math.exp(-(((d - ((now - w.t) / 1000) * 190) / 26) ** 2)) * w.size * 2.2 * (o.line / 100); if (now >= w.t && d > 4) { x += ((b[0] - w.x) / d) * z; y += ((b[1] - w.y) / d) * z; } }
        }
        const sink = hot && e < 600 && live ? Math.sin((e / 600) * Math.PI) * 0.14 : 0;
        c.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) scale(${f1((hot ? 1.05 : 1) * (1 - sink))}) rotate(${f1(live * Math.sin(s * 0.6 + i) * 2)})`);
        c.style.opacity = f1(g);
        if (i === on) flower.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) rotate(${f1(live * ((s * 4) % 360))})`);
      });
      bloom.to(E.hl === null ? 0 : 0.08 + 0.92 * k); bloom.step(dt);
      const z = Math.max(0, bloom.x), gone = fireAt ? ease.out(prog(now, fireAt, 330)) : 0;
      petals.forEach((c, i) => {
        const inner = i >= 9, j = inner ? i - 8.5 : i;
        c.setAttribute("d", petal(pr * (inner ? 1.36 : 1.66) * (0.5 + 0.5 * z), pr * 0.5 * (0.35 + 0.65 * z)));
        c.setAttribute("transform", `rotate(${f1((j * 360) / (inner ? 8 : 9) + gone * 40)}) translate(0 ${f1(-gone * (30 + 24 * rnd(i)))})`);
        c.style.opacity = f1((1 - gone) * Math.min(1, z * 9));
      });
    },
  };
};
