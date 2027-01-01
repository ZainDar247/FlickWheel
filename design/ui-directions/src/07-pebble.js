/* 07 Pebble. A ring no bigger than a coin. Only the thing you point at grows, out of the pebble and into a name. */
const DESIGN = {
  meta: { no: "07", name: "Pebble", theme: "dark", autoR: 52 },
  make(E) {
    const R = 72, H = 52; let puck, icons, neck, cap, clip, fill, txt, hub, spot, ca, cw, cp, cd, press, clip2, txt2, t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, sc, from = [0, 0], id = "pb" + uid++;
    const F1 = "600 16px 'Segoe UI Variable Text','Segoe UI',Inter", F2 = "12.5px 'Segoe UI Variable Text','Segoe UI',Inter";
    const build = () => {
      const n = E.items.length, s = n > 8 ? 16 : 19, r = n > 8 ? 54 : 49;
      icons.innerHTML = E.items.map((it, i) => { const [x, y] = pol(r, E.ang(i)); return `<g class="p-i" transform="translate(${f1(x)} ${f1(y)})">${iconG(it.icon, s, 1.8)}${it.folder ? `<circle class="p-f" cx="${f1(pol(s * .72, E.ang(i))[0])}" cy="${f1(pol(s * .72, E.ang(i))[1])}" r="1.8"/>` : ""}</g>`; }).join("");
      hub.innerHTML = E.folder ? iconG("ArrowLeft", 16, 2) : `<circle r="2.5" fill="currentColor"/>`; mark();
    };
    const mark = () => [...icons.children].forEach((x, i) => x.classList.toggle("on", i === E.hl));
    const say = () => { const it = E.items[E.hl]; if (!it) return; const a = E.err ? "Didn’t open" : cut(it.label, 210, F1), b = E.err || it.sub; txt.innerHTML = `<text class="p-n ${E.err ? "er" : ""}" y="${b ? -3 : 6}" text-anchor="middle">${esc(a)}</text><text class="p-s" y="15" text-anchor="middle">${esc(b)}</text>`; txt2.innerHTML = txt.innerHTML; cw.to(Math.max(textW(a, F1), textW(b, F2)) + 42); };
    return {
      inner: 24, extent: 84, capacity: 12, closeMs: 90, fireMs: 210,
      init() {
        ca = new Spring(0, 900, 48); cw = new Spring(60, 900, 50); cp = new Spring(0, 700, 42); press = new Spring(0, 1400, 46); cd = new Spring(0, 900, 60); sc = el("g", {}, E.g);
        const sh = el("g", { class: "p-sh" }, sc); neck = el("path", { class: "p-neck" }, sh); cap = el("rect", { class: "p-body" }, sh); puck = el("circle", { class: "p-body", r: R }, sh);
        const c = el("clipPath", { id }, sc); clip = el("rect", {}, c); fill = el("rect", { class: "p-fill" }, el("g", { "clip-path": `url(#${id})` }, sc)); txt = el("g", {}, sc); const c2 = el("clipPath", { id: id + "b" }, sc); clip2 = el("rect", {}, c2); txt2 = el("g", { class: "go" }, el("g", { "clip-path": `url(#${id}b)` }, sc));
        spot = el("circle", { class: "p-spot" }, sc); icons = el("g", {}, sc); hub = el("g", { class: "p-hub" }, sc);
      },
      open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; cp.snap(0); build(); },
      highlight(i, prev) { if (i !== null) { const a = E.ang(i); if (prev === null && cp.x < .2) ca.snap(a); else ca.to(near(a, ca.t)); cp.to(1); say(); if (cp.x < .2) cw.snap(cw.t); } else cp.to(0); mark(); beep(E, 520 + 30 * (i || 0), 18, "sine", .03); },
      level(d, a, o, t) { lt = t; cp.snap(0); build(); }, fire(i, t) { fireAt = t; press.v = 16; }, close(t) { closing = t; }, error() { errAt = performance.now(); say(); },
      frame(now, dt) {
        [ca, cw, cp, press].forEach((s) => s.step(dt)); const p = ease.out5(prog(now, t0, 130)), out = closing ? ease.io(prog(now, closing, 85)) : fireAt ? ease.io(prog(now, fireAt, 90, 115)) : 0, l = ease.out5(prog(now, lt, 160)), k = clamp(cp.x, 0, 1.15);
        sc.setAttribute("transform", `scale(${(lerp(.72, 1, p) * (1 - .15 * out)).toFixed(3)})`); sc.setAttribute("opacity", f1(lerp(.5, 1, p) * (1 - out)));
        const a = ca.x, s = Math.sin(a), c = Math.cos(a), w = lerp(26, cw.x, k), h = lerp(26, H, k), sg = (v) => clamp(v * 1.7, -1, 1), sh = now - errAt < 300 && !RM ? Math.sin((now - errAt) / 22) * 6 * (1 - (now - errAt) / 300) : 0;
        let x = lerp(s * 48, s * (R + 12) + sg(s) * w / 2, k) + sh, y = lerp(-c * 48, -c * (R + 12) - sg(c) * h / 2, k);
        // the name always stays on the screen, so the pebble itself can open right in a corner
        const q = E.scale, X = (v, c0, max, half) => clamp(v, (-c0 + 8) / q + half, (max - c0 - 8) / q - half); if (k > .2) { x = X(x, E.px.x, E.W, w / 2); y = X(y, E.py.x, E.H, h / 2); }
        const at = { x: f1(x - w / 2), y: f1(y - h / 2), width: f1(w), height: f1(h), rx: f1(h / 2) }; set(cap, at); set(clip, at); cap.style.opacity = neck.style.opacity = k > .02 ? 1 : 0;
        const [nx, ny] = pol(R - 14, a), ex = clamp(nx * 1.9, x - w / 2 + 24, x + w / 2 - 24), ey = clamp(ny * 1.9, y - 8, y + 8); const dl = Math.hypot(ex - nx, ey - ny) || 1, ux = (ey - ny) / dl, uy = -(ex - nx) / dl, kk = clamp(k, 0, 1), W0 = 34 * kk, W1 = 20 * kk, WM = 9 * kk, mx = (nx + ex) / 2, my = (ny + ey) / 2; neck.setAttribute("d", `M${f1(nx + ux * W0)} ${f1(ny + uy * W0)}Q${f1(mx + ux * WM)} ${f1(my + uy * WM)} ${f1(ex + ux * W1)} ${f1(ey + uy * W1)}L${f1(ex - ux * W1)} ${f1(ey - uy * W1)}Q${f1(mx - ux * WM)} ${f1(my - uy * WM)} ${f1(nx - ux * W0)} ${f1(ny - uy * W0)}Z`);
        set(clip2, { x: f1(x - w / 2), y: f1(y - h / 2), height: f1(h), width: f1(w * (fireAt ? 1 : E.dwell)) }); set(fill, { x: f1(x - w / 2), y: f1(y - h / 2), height: f1(h), width: f1(w * (fireAt ? 1 : E.dwell)) });
        txt.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) scale(${(lerp(.6, 1, k) * (1 + .05 * press.x)).toFixed(3)})`); txt.style.opacity = clamp(k * 1.5 - .4, 0, 1); txt2.setAttribute("transform", txt.getAttribute("transform")); txt2.style.opacity = txt.style.opacity;
        const n = E.items.length, [sx, sy] = pol(n > 8 ? 54 : 49, a); set(spot, { cx: f1(sx), cy: f1(sy), r: f1((n > 8 ? 13 : 16) * clamp(k, 0, 1.1)) });
        icons.style.opacity = f1(l); icons.setAttribute("transform", `scale(${lerp(.6, 1, l).toFixed(3)})`); puck.setAttribute("r", f1(lerp(R * .8, R, l)));
      },
    };
  },
  settings: (S, F) => `<div class="u pb"><main>${pagesOf(S, F, { zoom: 1.6 })}</main><nav>${tabs(S)}</nav></div>`,
};
