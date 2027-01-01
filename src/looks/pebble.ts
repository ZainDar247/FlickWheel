/** Pebble: a ring no bigger than a coin. Only the thing you point at grows, out of the pebble and into a name. */
import type { Look } from "./engine";
import { symbol } from "./items";
import { clamp, cut, ease, el, esc, f1, iconG, lerp, motion, near, pol, prog, set, Spring, textW } from "./kit";

let uid = 0;

export const pebble: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, ct = o.centreText / 100, is = o.iconSize / 100, sw = 1.8 * (o.iconStroke / 100);
  const R = 72 * (o.ringWidth / 100), FAMILY = E.family("'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"), NAME = `600 ${16 * ct}px ${FAMILY}`, SUB = `400 ${12.5 * ct}px ${FAMILY}`;
  const ca = new Spring(0, 900, 48), cw = new Spring(60, 900, 50), cp = new Spring(0, 700, 42), press = new Spring(0, 1400, 46), id = `pebble${uid++}`;
  const sc = el("g", {}, E.g), shape = el("g", { class: "p-sh" }, sc), neck = el("path", { class: "p-body" }, shape), cap = el("rect", { class: "p-body" }, shape), puck = el("circle", { class: "p-body", r: R }, shape);
  const clip = el("rect", {}, el("clipPath", { id }, sc)), part = el("rect", {}, el("clipPath", { id: id + "b" }, sc));
  const fill = el("rect", { class: "p-fill" }, el("g", { "clip-path": `url(#${id})` }, sc)), txt = el("g", {}, sc), over = el("g", { class: "p-over" }, el("g", { "clip-path": `url(#${id}b)` }, sc));
  const spot = el("circle", { class: "p-spot" }, sc), icons = el("g", {}, sc), hub = el("g", { class: "p-hub" }, sc);
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, H = 52;
  const many = () => E.items.length > 8, ring = () => R - (many() ? 18 : 23);

  const mark = () => [...icons.children].forEach((x, i) => x.classList.toggle("on", i === E.hl));
  const build = () => {
    const s = (many() ? 16 : 19) * is;
    icons.innerHTML = E.items.map((it, i) => {
      const a = E.ang(i), [x, y] = pol(ring(), a), [u, v] = pol(s * 0.74, a);
      return `<g class="p-i" transform="translate(${f1(x)} ${f1(y)})">${symbol(it, s, sw, E.images, true)}${it.folder && o.folderMarks ? `<circle class="p-f" cx="${f1(u)}" cy="${f1(v)}" r="1.8"/>` : ""}</g>`;
    }).join("");
    hub.innerHTML = E.folder ? iconG("ArrowLeft", 16, 2) : `<circle r="2.5" fill="currentColor"/>`;
    mark();
  };
  const say = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    if (!it) return;
    const a = E.err ? "Didn’t open" : cut(it.label, 220, NAME), b = E.err ? cut(E.err, 300, SUB) : o.details ? cut(it.sub, 240, SUB) : "";
    txt.innerHTML = `<text class="p-n${E.err ? " er" : ""}" y="${f1((b ? -3 : 5.5) * ct)}" text-anchor="middle">${esc(a)}</text><text class="p-s" y="${f1(15 * ct)}" text-anchor="middle">${esc(b)}</text>`;
    over.innerHTML = txt.innerHTML;
    H = (b ? 52 : 38) * Math.max(0.8, ct);
    cw.to(Math.max(textW(a, NAME), textW(b, SUB)) + 42);
    fill.style.fill = spot.style.fill = it.color ?? "";
  };

  return {
    inner: 24 * cs, extent: R + 12, closeMs: 90, fireMs: 210,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9; cp.snap(0); build(); },
    highlight(i, prev) {
      if (i !== null) { const a = E.ang(i); if (prev === null && cp.x < 0.2) ca.snap(a); else ca.to(near(a, ca.t)); cp.to(1); say(); if (cp.x < 0.2) cw.snap(cw.t); } else cp.to(0);
      mark();
    },
    level(_, __, t) { lt = t; cp.snap(0); build(); },
    fire(_, t) { fireAt = t; press.v = 16; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      for (const s of [ca, cw, cp, press]) s.step(dt);
      const p = ease.out5(prog(now, t0, 130)), out = closing ? ease.io(prog(now, closing, 85)) : fireAt ? ease.io(prog(now, fireAt, 90, 115)) : 0, l = ease.out5(prog(now, lt, 160)), k = clamp(cp.x, 0, 1.15);
      sc.setAttribute("transform", `scale(${(lerp(0.72, 1, p) * (1 - 0.15 * out)).toFixed(3)})`);
      sc.setAttribute("opacity", f1(lerp(0.5, 1, p) * (1 - out)));
      const a = ca.x, s = Math.sin(a), c = Math.cos(a), w = lerp(26, cw.x, k), h = lerp(26, H, k), side = (v: number) => clamp(v * 1.7, -1, 1);
      const shake = now - errAt < 300 && !motion.still ? Math.sin((now - errAt) / 22) * 6 * (1 - (now - errAt) / 300) : 0, r0 = ring();
      let x = lerp(s * r0, s * (R + 12) + (side(s) * w) / 2, k) + shake, y = lerp(-c * r0, -c * (R + 12) - (side(c) * h) / 2, k);
      // the name always stays on the screen, so the pebble itself can open right in a corner
      const q = E.scale, keep = (v: number, at: number, max: number, half: number) => { const lo = (-at + 6) / q + half, hi = (max - at - 6) / q - half; return lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi); };
      if (k > 0.2) { x = keep(x, E.px.x, E.root.clientWidth, w / 2); y = keep(y, E.py.x, E.root.clientHeight, h / 2); }
      const box = { x: f1(x - w / 2), y: f1(y - h / 2), width: f1(w), height: f1(h), rx: f1(h / 2) };
      set(cap, box); set(clip, box);
      cap.style.opacity = neck.style.opacity = k > 0.02 ? "1" : "0";
      const [nx, ny] = pol(R - 14, a), ex = clamp(nx * 1.9, x - w / 2 + 24, x + w / 2 - 24), ey = clamp(ny * 1.9, y - 8, y + 8), len = Math.hypot(ex - nx, ey - ny) || 1;
      const ux = (ey - ny) / len, uy = -(ex - nx) / len, kk = clamp(k, 0, 1), W0 = 34 * kk, W1 = 20 * kk, WM = 9 * kk, mx = (nx + ex) / 2, my = (ny + ey) / 2, P = (px: number, py: number, d: number) => `${f1(px + ux * d)} ${f1(py + uy * d)}`;
      neck.setAttribute("d", `M${P(nx, ny, W0)}Q${P(mx, my, WM)} ${P(ex, ey, W1)}L${P(ex, ey, -W1)}Q${P(mx, my, -WM)} ${P(nx, ny, -W0)}Z`);
      const done = { x: box.x, y: box.y, height: box.height, width: f1(Math.max(0, w * (fireAt ? 1 : E.dwell))) };
      set(fill, done); set(part, done);
      const at = `translate(${f1(x)} ${f1(y)}) scale(${(lerp(0.6, 1, k) * (1 + 0.05 * press.x)).toFixed(3)})`;
      for (const t of [txt, over]) { t.setAttribute("transform", at); t.style.opacity = String(clamp(k * 1.5 - 0.4, 0, 1)); }
      const [sx, sy] = pol(r0, a);
      set(spot, { cx: f1(sx), cy: f1(sy), r: f1((many() ? 13 : 16) * Math.max(0.8, is) * clamp(k, 0, 1.1)) });
      icons.style.opacity = f1(l);
      icons.setAttribute("transform", `scale(${lerp(0.6, 1, l).toFixed(3)})`);
      puck.setAttribute("r", f1(lerp(R * 0.8, R, l)));
    },
  };
};
