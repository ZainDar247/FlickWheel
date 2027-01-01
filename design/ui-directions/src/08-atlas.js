/* 08 Atlas. The ring is an island on a relief map, and the ground rises under your pointer. Contours are computed live. */
const GN = 50, GC = 8.1, GH = (GN - 1) * GC / 2;
/** closed outlines of everything higher than `lv` (marching squares) */
function contours(h, lv) {
  const next = new Map(), pt = new Map(), E4 = [[], [[3, 2]], [[2, 1]], [[3, 1]], [[1, 0]], [[3, 2], [1, 0]], [[2, 0]], [[3, 0]], [[0, 3]], [[0, 2]], [[0, 3], [2, 1]], [[0, 1]], [[1, 3]], [[1, 2]], [[2, 3]], []];
  for (let y = 0; y < GN - 1; y++) for (let x = 0; x < GN - 1; x++) {
    const i = y * GN + x, a = h[i], b = h[i + 1], c = h[i + GN + 1], d = h[i + GN], k = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0); if (!k || k === 15) continue;
    const key = [i * 2, (i + 1) * 2 + 1, (i + GN) * 2, i * 2 + 1], P = (e) => { const q = key[e]; if (!pt.has(q)) { const t = e === 0 ? (lv - a) / (b - a) : e === 1 ? (lv - b) / (c - b) : e === 2 ? (lv - d) / (c - d) : (lv - a) / (d - a); pt.set(q, [(x + (e === 1 ? 1 : e === 3 ? 0 : t)) * GC - GH, (y + (e === 0 ? 0 : e === 2 ? 1 : t)) * GC - GH]); } return q; };
    for (const [f, t] of E4[k]) next.set(P(f), P(t));
  }
  const loops = []; while (next.size) { const s = next.keys().next().value; let q = s; const l = []; while (next.has(q)) { l.push(pt.get(q)); const n = next.get(q); next.delete(q); q = n; } if (l.length > 3) loops.push(l); } return loops;
}
const smooth = (l) => { const n = l.length, m = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`; let d = "M" + m(l[n - 1], l[0]); for (let i = 0; i < n; i++) d += `Q${l[i][0].toFixed(1)} ${l[i][1].toFixed(1)} ${m(l[i], l[(i + 1) % n])}`; return d + "Z"; };
const _mem = new Map(), memo = (k, f) => { if (!_mem.has(k)) { if (_mem.size > 90) _mem.clear(); _mem.set(k, f()); } return _mem.get(k); };
const LV = [0, .2, .4, .6, .82, 1.04, 1.26];
const DESIGN = {
  meta: { no: "08", name: "Atlas", theme: "light", autoR: 112 },
  make(E) {
    const RI = 117, XY = GN * GN; let base = new Float32Array(XY), was = new Float32Array(XY), h = new Float32Array(XY), hills = [], sp = [], layers = [], water, lab, mid, route, flag, t0 = 0, lt = -1e9, closing = 0, fireAt = 0, fi = 0, sc, busy = 9, errAt = -1e9, lift = new Spring(1, 300, 22);
    const land = (seed) => memo(`l${seed}:${E.items.length}`, () => { const b = new Float32Array(XY), n = E.items.length; for (let y = 0; y < GN; y++) for (let x = 0; x < GN; x++) { const X = x * GC - GH, Y = y * GC - GH, r = Math.hypot(X, Y), a = angOf(X, Y), co = 167 + 7 * Math.sin(3 * a + seed) + 5 * Math.sin(5 * a - seed * 1.7) + 3 * Math.sin(9 * a + seed * 2.3); let v = Math.min(.34, (co - r) / 36) + .05 * Math.sin(X / 23 + seed) * Math.cos(Y / 19 - seed) - 1.1 * Math.exp(-Math.pow(r / (57 + 3 * Math.sin(4 * a + seed)), 6)); for (let i = 0; i < n; i++) { const [px, py] = pol(RI, E.ang(i)); v += .17 * Math.exp(-((X - px) ** 2 + (Y - py) ** 2) / 620); } b[y * GN + x] = v; } return b; });
    const hill = (i) => memo(`h${i}:${E.items.length}`, () => { const o = new Float32Array(XY), [px, py] = pol(RI + 4, E.ang(i)); for (let y = 0; y < GN; y++) for (let x = 0; x < GN; x++) { const d = Math.hypot(x * GC - GH - px, y * GC - GH - py); o[y * GN + x] = 1.02 * Math.exp(-Math.pow(d / 42, 2.2)) + .05 * Math.exp(-d / 60) * Math.sin(d / 6); } return o; });
    const words = (s, w, f, n) => wrap(s, w, f, n);
    const build = () => { const n = E.items.length, room = Math.min(88, TAU * RI / n - 6); hills = E.items.map((_, i) => hill(i)); sp = E.items.map(() => new Spring(0, 420, 27)); busy = 9; lab.innerHTML = E.items.map((it, i) => { const nm = n < 11; return `<g class="a-it"><g transform="translate(0 ${nm ? -9 : 0})">${iconG(it.icon, 22, 1.8)}</g>${nm ? `<text text-anchor="middle" y="18">${esc(cut(it.label, room, "700 14.5px 'Alegreya S'"))}</text>` : ""}${it.folder ? `<path class="tr" transform="translate(0 ${nm ? 27 : 18})" d="M-9 4L-4.5 -3L0 4ZM0 4L4.5 -3L9 4Z"/>` : ""}</g>`; }).join(""); say(); };
    const say = () => { const it = E.items[E.hl], T = (a, b, c = "") => { const l = words(a, 92, "700 17px 'Alegreya S'", 2), y = l.length > 1 ? -9 : -1; mid.innerHTML = `<text class="a-t ${c}" text-anchor="middle">${lines(l, y, 17, 1.05)}</text><text class="a-s" text-anchor="middle">${lines(words(b, 88, "italic 500 13px 'Alegreya S'", 2), y + l.length * 18 - 2, 13, 1.05)}</text>`; };
      if (E.err) T("Lost", E.err, "er"); else if (it) T(it.label, it.sub); else if (E.folder) T(E.folder.label, E.folder.children.length ? "click to go back" : "uncharted"); else mid.innerHTML = `<g class="a-s">${iconG("Compass", 22, 1.6)}</g>`; [...lab.children].forEach((c, i) => c.classList.toggle("on", i === E.hl)); };
    return {
      inner: 52, extent: 190, capacity: 12, closeMs: 110, fireMs: 290,
      init() { sc = el("g", {}, E.g); water = el("path", { class: "a-w" }, sc); LV.forEach((_, i) => { const g = el("g", {}, sc); layers.push([el("path", { class: "a-sh", transform: "translate(1.5 2.5)" }, g), el("path", { class: "a-l l" + i, "fill-rule": "evenodd" }, g)]); }); route = el("g", { class: "a-r" }, sc); lab = el("g", {}, sc); flag = el("g", { class: "a-fl" }, sc); flag.innerHTML = `<path d="M0 0V-34" class="po"/><path class="cl" d="M0 -34L22 -28L0 -20Z"/>`; mid = el("g", {}, sc); },
      open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; base = land(1.3 + E.path.length * 2.1 + (E.folder ? E.folder.label.length : 0)); was = base; build(); lift.snap(RM || E.embed ? 1 : .35); lift.to(1); },
      highlight(i) { sp.forEach((s, k) => s.to(k === i ? 1 : 0)); busy = 9; say(); },
      level(d, a, o, t) { was = Float32Array.from(h); lt = t; base = land(1.3 + E.path.length * 2.1 + (E.folder ? E.folder.label.length : 0) + E.page); build(); },
      fire(i, t) { fireAt = t; fi = i; }, close(t) { closing = t; busy = 9; }, error() { errAt = performance.now(); busy = 9; say(); },
      frame(now, dt) {
        const p = ease.out5(prog(now, t0, 140)), out = closing ? ease.io(prog(now, closing, 105)) : fireAt ? ease.io(prog(now, fireAt, 100, 185)) : 0, l = ease.out(prog(now, lt, 210)); lift.step(dt); sp.forEach((s) => s.step(dt));
        sc.setAttribute("transform", `scale(${(lerp(.9, 1, p) * (1 - .05 * out)).toFixed(3)})`); sc.setAttribute("opacity", f1(lerp(.5, 1, p) * (1 - out)));
        if (l < 1 || Math.abs(lift.v) > .01 || sp.some((s) => Math.abs(s.v) > .004 || Math.abs(s.t - s.x) > .004)) busy = 3; else if (E.dwell || now - errAt < 500) busy = Math.max(busy, 1);
        if (busy > 0) { busy--; const q = now - errAt < 420 && !RM ? .25 * Math.sin((now - errAt) / 25) * (1 - (now - errAt) / 420) : 0, act = sp.map((s, i) => [s.x + (i === E.hl ? .16 * E.dwell + q : 0), hills[i]]).filter((x) => Math.abs(x[0]) > .004); for (let i = 0; i < XY; i++) { let v = l < 1 ? lerp(was[i], base[i], l) : base[i]; if (v > 0) v *= lift.x; for (const [k, g] of act) v += k * g[i]; h[i] = v; }
          const w = contours(h, -.32).sort((a, b) => b.length - a.length)[0]; if (w) water.setAttribute("d", smooth(w)); LV.forEach((v, i) => { const d = contours(h, v).map(smooth).join(""); layers[i][0].setAttribute("d", d); layers[i][1].setAttribute("d", d); }); }
        [...lab.children].forEach((c, i) => { const [x, y] = pol(RI, E.ang(i)), s = sp[i] ? sp[i].x : 0; c.setAttribute("transform", `translate(${f1(x)} ${f1(y - 5 * s)}) scale(${(1 + .1 * s).toFixed(3)})`); c.style.opacity = lt < 0 ? 1 : f1(clamp(l * 1.6 - .2, 0, 1)); });
        let dots = ""; if (E.hl !== null && !E.items[E.hl].kind.startsWith("x")) { const a = E.ang(E.hl), k = fireAt ? 1 : E.dwell; for (let j = 0; j < 7; j++) if (k > (j + .5) / 7) { const u = (j + .5) / 7, [x, y] = pol(lerp(58, 96, u), a + .16 * Math.sin(u * 5)); dots += `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.3"/>`; } } if (route._h !== dots) route.innerHTML = route._h = dots;
        if (fireAt) { const [x, y] = pol(RI, E.ang(fi)), k = ease.back ? ease.back(prog(now, fireAt, 130)) : 1; flag.setAttribute("transform", `translate(${f1(x + 22)} ${f1(y - 4)}) scale(${Math.max(0, k).toFixed(3)})`); flag.style.display = ""; } else flag.style.display = "none";
      },
    };
  },
  settings: (S, F) => `<div class="u at"><header><h1>FlickWheel</h1><nav>${tabs(S)}</nav></header><main>${pagesOf(S, F, { modeName: "Time of day", modes: ["Day", "Night"] })}</main></div>`,
  afterSettings(host) { const u = host.querySelector(".at"), s = document.createElementNS(NS, "svg"); s.setAttribute("class", "topo"); let d = ""; const W = 1400, HH = 900; for (let k = 0; k < 9; k++) { const l = []; for (let j = 0; j < 60; j++) { const a = TAU * j / 60, r = 90 + k * 62 + 16 * Math.sin(3 * a + k * .4) + 12 * Math.sin(5 * a - k * .3), q = pol(r, a); l.push([W * .82 + q[0] * 1.25, HH * .1 + q[1]]); } d += smooth(l); } s.innerHTML = `<path d="${d}"/>`; u.prepend(s); },
};
