/** Umbra: the pointer is the light. Everything on the slab stands up, and its shadow runs away from you. */
import type { Look } from "./engine";
import { clamp, ease, el, f1, hull, lerp, motion, pol, prog, set, Spring } from "./kit";
import { aim, face, own, words } from "./parts";

let uid = 0;
const SOFT = [0.5, 0.78, 1.05]; // three shadows over each other make a soft edge

export const umbra: Look = (E) => {
  const { c: o } = E, R0 = 47 * (o.centreSize / 100), RP = R0 + 89 * (o.ringWidth / 100), RS = RP + 62, long = o.line / 100, id = `umbra${uid++}`, FAMILY = E.family("'Red Hat',system-ui,sans-serif");
  const lx = new Spring(-0.55 * RS, 220, 26), ly = new Spring(-0.86 * RS, 220, 26), h = new Spring(0, 150, 17);
  const sc = el("g", {}, E.g);
  sc.innerHTML = `<defs><radialGradient id="${id}"><stop offset="0" class="g0"/><stop offset=".35" class="g1"/><stop offset="1" class="g2"/></radialGradient><clipPath id="${id}c"><circle r="${f1(RS)}"/></clipPath></defs><circle r="${f1(RS)}" cy="5" class="ed"/><circle r="${f1(RS)}" class="sl"/><g clip-path="url(#${id}c)"><circle class="gl" r="1" fill="url(#${id})"/><path class="sh"/><path class="sh"/><path class="sh"/></g><circle r="${f1(RS - 0.8)}" class="ri"/><g class="ps"></g><circle r="${f1(R0)}" class="hu"/><g class="t"></g><circle class="gw" r="0"/><circle class="dk" r="${f1(RS)}"/><circle class="fd" r="${f1(RS)}"/>`;
  const q = <T extends Element>(s: string) => sc.querySelector<T>(s)!, shadows = [...sc.querySelectorAll(".sh")], glow = q(".gl"), pucks = q(".ps"), text = q(".t"), grow = q<SVGElement>(".gw"), flood = q<SVGElement>(".fd"), dark = q<SVGElement>(".dk");
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, pr = 42, ups: Spring[] = [], from: [number, number] = [0, 0], parts: { wall: Element; top: Element; sun: Element }[] = [];

  const build = () => {
    const n = E.items.length;
    pr = Math.min(42, RP * Math.sin(Math.PI / Math.max(4, n)) * 0.84);
    ups = E.items.map(() => new Spring(0, 500, 26));
    pucks.innerHTML = E.items.map((it) => `<g class="p"${own(it)}><path class="wa"/><g class="to"><circle r="${f1(pr)}" class="fa"/>${it.folder && o.folderMarks ? `<circle r="${f1(pr - 4.5)}" class="st"/><circle r="${f1(pr - 9)}" class="st"/>` : ""}<circle class="su" r="0"/>${face(E, it, { w: pr * 2 - 14, size: 11.5, font: FAMILY, icon: 21, sw: 1.7 })}</g></g>`).join("");
    parts = [...pucks.children].map((g) => ({ wall: g.children[0], top: g.children[1], sun: g.querySelector(".su")! }));
    mark(); say();
  };
  const mark = () => [...pucks.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const say = () => { text.innerHTML = words(E, { w: R0 * 1.7, size: 15, sub: 11.5, font: FAMILY, err: "No light" }); };

  return {
    inner: R0 + 3, extent: RS + 4, closeMs: 130, fireMs: 320,
    open(t) {
      t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9;
      const late = E.now() - t > 1000;
      h.snap(late || E.embed || motion.still ? 1 : 0); h.to(1);
      if (!late) { lx.snap(-0.55 * RS); ly.snap(-0.86 * RS); }
      build();
    },
    highlight() { mark(); say(); },
    level(dir, a, t) { lt = t; from = dir === "out" ? [0, 0] : pol(RP, a); build(); h.snap(0); h.to(1); },
    fire(_, t) { fireAt = t; h.to(0); },
    close(t) { closing = t; h.to(0); },
    error() { errAt = E.now(); h.snap(1); say(); },
    frame(now, dt) {
      const A = aim(E, RP + 40), k = E.hl === null ? 0 : fireAt ? 1 : E.dwell;
      if (A) { const m = Math.min(1, (RS + 38) / (Math.hypot(...A) || 1)); lx.to(A[0] * m); ly.to(A[1] * m); } else { lx.to(-0.55 * RS); ly.to(-0.86 * RS); }
      lx.step(dt); ly.step(dt); h.step(dt);
      const H = Math.max(0, h.x), d = ["", "", ""], out = closing ? ease.io(prog(now, closing, 120)) : fireAt ? ease.io(prog(now, fireAt, 130, 185)) : 0, p = ease.out(prog(now, t0, 110));
      const cast = (x: number, y: number, r: number, z: number) => SOFT.forEach((s, j) => { const f = z * s * long; if (f > 0.002) d[j] += hull(x, y, r * 0.98, x + (x - lx.x) * f, y + (y - ly.x) * f, r * (1 + f * 0.55)); });
      E.items.forEach((_, i) => {
        const u = ups[i], [x, y] = pol(RP, E.ang(i));
        u.to(i === E.hl ? 1 : 0); u.step(dt);
        const z = H * (1 + 0.9 * u.x), s = 1 + 0.075 * z, r = 1 + 0.05 * z;
        cast(x, y, pr, 0.36 * z);
        parts[i].wall.setAttribute("d", hull(x, y, pr, x * s, y * s, pr * r));
        parts[i].top.setAttribute("transform", `translate(${f1(x * s)} ${f1(y * s)}) scale(${r.toFixed(3)})`);
        parts[i].sun.setAttribute("r", f1(i === E.hl ? pr * Math.sqrt(k) : 0)); // the light fills it while you rest
      });
      cast(0, 0, R0, 0.17 * H);
      shadows.forEach((s, j) => s.setAttribute("d", d[j]));
      glow.setAttribute("transform", `translate(${f1(lx.x)} ${f1(ly.x)}) scale(${f1(RS * (1.08 + 0.65 * k))})`);
      const f = prog(now, lt, 190), g = ease.out(f);
      set(grow, { r: f < 1 ? f1(lerp(pr, RS, g)) : 0, cx: f1(from[0] * (1 - g)), cy: f1(from[1] * (1 - g)) });
      grow.style.opacity = f1(1 - f * f);
      flood.style.opacity = f1(fireAt ? ease.out(prog(now, fireAt, 170)) * 0.92 : 0);
      const e = now - errAt;
      dark.style.opacity = e < 420 && !motion.still ? f1(0.5 * (1 - e / 420) * (Math.floor(e / 60) % 2 ? 0.5 : 1)) : "0";
      sc.setAttribute("opacity", f1(clamp(lerp(0.3, 1, p) * (1 - out), 0, 1)));
      sc.setAttribute("transform", `scale(${lerp(0.96, 1, p).toFixed(3)})`);
    },
  };
};
