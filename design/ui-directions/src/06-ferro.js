/* 06 Ferro. The ring is a liquid and the pointer is a magnet. A small spring simulation of one closed outline. */
const N = 180;
const DESIGN = {
  meta: { no: "06", name: "Ferro", theme: "dark", autoR: 100 },
  make(E) {
    const BASE = 150, RI = 108; let body, dark = [], rims = [], hot, icons, mid, r = new Float32Array(N), v = new Float32Array(N), t0 = 0, lt = 0, closing = 0, fireAt = 0, fa = 0, mag, pull, sp = [], errAt = -1e9, sc, sx, off = [0, 0];
    const F = (s) => `600 ${s}px Rubik`;
    const build = () => { const n = E.items.length, rm = Math.min(86, TAU * RI / n - 8), nm = n < 10; sp = E.items.map(() => new Spring(0, 800, 36)); icons.innerHTML = E.items.map((it) => `<g class="e-it ${it.folder ? "fo" : ""}"><g transform="translate(0 ${nm ? -9 : 0})">${iconG(it.icon, 23, 1.8)}</g>${nm ? `<text text-anchor="middle" y="18">${esc(cut(it.label, rm, F(12.5)))}</text>` : ""}${it.folder ? `<g class="dots" transform="translate(0 ${nm ? 27 : 19})"><circle cx="-5" r="1.6"/><circle r="1.6"/><circle cx="5" r="1.6"/></g>` : ""}</g>`).join(""); say(); };
    const say = () => {
      const it = E.items[E.hl], T = (a, b, c = "") => { const l = wrap(a, 104, F(18), 2), y = l.length > 1 ? -10 : -1; mid.innerHTML = `<text class="e-t ${c}" text-anchor="middle">${lines(l, y, 18, 1.1)}</text><text class="e-s" text-anchor="middle">${lines(wrap(b, 98, "400 12px Rubik", 2), y + l.length * 19, 12)}</text>`; };
      if (E.err) T("Didn’t open", E.err, "er"); else if (it) T(it.label, it.sub); else if (E.folder) T(E.folder.label, E.folder.children.length ? "Click to go back" : "Nothing in it yet"); else mid.innerHTML = `<g class="e-s">${iconG("X", 20, 2)}</g>`;
      [...icons.children].forEach((c, i) => c.classList.toggle("on", i === E.hl)); icons.classList.toggle("some", E.hl !== null);
    };
    return {
      inner: 58, extent: 196, capacity: 12, closeMs: 130, fireMs: 240,
      init() {
        E.px = new Spring(0, 520, 34); E.py = new Spring(0, 520, 34); mag = new Spring(0, 700, 44); pull = new Spring(0, 520, 25); sc = el("g", {}, E.g);
        body = el("path", { class: "e-body" }, sc); for (let i = 0; i < 6; i++) dark.push(el("path", { class: "e-rim", style: `stroke:color-mix(in srgb,var(--liq),var(--und) ${(i + 1) * 16}%);stroke-width:8` }, sc)); for (let i = 0; i < 14; i++) rims.push(el("path", { class: "e-rim", style: `stroke:color-mix(in srgb,var(--liq),var(--rim) ${(i + 1) * 7}%);stroke-width:${2.5 + i * .16}` }, sc)); hot = el("path", { class: "e-hot" }, sc); icons = el("g", {}, sc); mid = el("g", {}, sc);
      },
      open(t) { t0 = lt = t; closing = fireAt = 0; const still = RM || E.embed; for (let i = 0; i < N; i++) { r[i] = still ? BASE : 26; v[i] = still ? 0 : 2300 + 260 * Math.sin(i * .21) + 180 * Math.sin(i * .63); } pull.snap(0); build(); },
      highlight(i, prev) { if (i !== null) { const a = E.ang(i); if (prev === null) mag.snap(a); else mag.to(near(a, mag.t)); pull.to(1); } else pull.to(0); say(); },
      origin(dir, a, o, fx, fy) { sx = [fx, fy]; },
      level(d, a, o, t) {
        lt = t; pull.snap(0); if (!RM) { let bx = E.px.x - E.cx, by = E.py.x - E.cy; const dist = Math.min(170, Math.hypot(bx, by) / E.scale); if (dist > 8) { const back = angOf(bx, by); E.px.snap(E.cx); E.py.snap(E.cy); for (let i = 0; i < N; i++) { const c = Math.max(0, Math.cos(near(TAU * i / N - back, 0))); r[i] = 62 + dist * 1.15 * Math.pow(c, 5); v[i] = 1500 * (1 - Math.pow(c, 2)); } } else for (let i = 0; i < N; i++) { r[i] = 74; v[i] = 1400; } }
        build();
      },
      fire(i, t) { fireAt = t; fa = E.ang(i); }, close(t) { closing = t; }, error() { errAt = performance.now(); say(); },
      frame(now, dt) {
        const still = RM, fz = fireAt ? prog(now, fireAt, 230) : 0, cz = closing ? prog(now, closing, 125) : 0; mag.step(dt); pull.step(dt);
        const n = E.items.length, half = Math.min(.42, TAU / n / 2 * 1.1), dw = E.dwell, amp = pull.x * (40 + 34 * dw) + (fireAt ? 80 * Math.sin(Math.min(1, fz * 1.6) * Math.PI / 2) : 0), base = fireAt ? lerp(BASE, 8, ease.io(fz)) : closing ? lerp(BASE, 0, ease.io(cz)) : BASE;
        const ptr = E.source === "pointer" && E.hl !== null && !E.embed ? near(angOf(E.dx || 0, E.dy || 0), mag.x) : mag.x, lean = clamp(ptr - mag.x, -half, half) * .5, bristle = clamp(1 - (now - errAt) / 520, 0, 1), tm = now / 1000;
        const tgt = (i) => { const a = TAU * i / N, d = near(a - mag.x - lean, 0), e = Math.exp(-Math.pow(Math.abs(d) / half, 1.7)), env = Math.exp(-d * d / .42), tooth = Math.pow(.5 + .5 * Math.cos(d * 24), 3); return base + amp * e + pull.x * (still ? 0 : 9 * dw) * tooth * env * (1 - e) - pull.x * 7 * (1 - env) + (still ? 0 : bristle * 24 * Math.pow(.5 + .5 * Math.cos(a * 30), 3) + 1.1 * Math.sin(a * 3 + tm * 1.7) + .8 * Math.sin(a * 5 - tm * 1.3)); };
        if (still) for (let i = 0; i < N; i++) r[i] = tgt(i);
        else { const T = new Float32Array(N); for (let i = 0; i < N; i++) T[i] = tgt(i); const K = fireAt || closing ? 1900 : 1150, C = fireAt || closing ? 80 : 38, W = 2400; let s = Math.max(1, Math.ceil(dt / .004)); const h = dt / s; while (s--) { for (let i = 0; i < N; i++) v[i] += (K * (T[i] - r[i]) - C * v[i] + W * (r[(i + 1) % N] + r[(i + N - 1) % N] - 2 * r[i])) * h; for (let i = 0; i < N; i++) r[i] = Math.max(1, r[i] + v[i] * h); } }
        const X = [], Y = []; for (let i = 0; i < N; i++) { const p = pol(r[i], TAU * i / N); X.push(p[0]); Y.push(p[1]); }
        const curve = (xs, ys) => { let d = `M${f1((xs[N - 1] + xs[0]) / 2)} ${f1((ys[N - 1] + ys[0]) / 2)}`; for (let i = 0; i < N; i++) { const j = (i + 1) % N; d += `Q${f1(xs[i])} ${f1(ys[i])} ${f1((xs[i] + xs[j]) / 2)} ${f1((ys[i] + ys[j]) / 2)}`; } return d + "Z"; };
        body.setAttribute("d", curve(X, Y));
        // light falls from the top left: brightness of the rim follows the slope of the surface
        const nx = [], ny = []; for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, tx = X[b] - X[a], ty = Y[b] - Y[a], l = Math.hypot(tx, ty) || 1; nx.push(ty / l); ny.push(-tx / l); }
        const seg = Array(14).fill(""); let hs = ""; const us = Array(6).fill(""); const IN = 5, P = (i, q) => `${f1(X[i] - nx[i] * q)} ${f1(Y[i] - ny[i] * q)}`;
        for (let i = 0; i < N; i++) { const j = (i + 1) % N, li = Math.max(0, -nx[i] * .6 - ny[i] * .8), lo = Math.max(0, nx[i] * .6 + ny[i] * .8), b = Math.pow(li, 2.6) + .28 * Math.pow(lo, 5), q = Math.min(13, Math.floor(b * 14.4 - .4)); if (q >= 0) seg[q] += `M${P(i, IN)}L${P(j, IN)}`; const u = Math.min(5, Math.floor((lo - .15) * 7)); if (u >= 0) us[u] += `M${P(i, 8)}L${P(j, 8)}`; const d = Math.abs(near(TAU * i / N - mag.x - lean, 0)); if (pull.x > .05 && d < half * (.35 + .9 * dw)) hs += `M${P(i, IN)}L${P(j, IN)}`; }
        rims.forEach((p, i) => p.setAttribute("d", seg[i])); dark.forEach((p, i) => p.setAttribute("d", us[i])); hot.setAttribute("d", hs); hot.style.opacity = clamp(pull.x, 0, 1);
        const lp = still ? 1 : ease.out(prog(now, lt, 110)), gone = fireAt ? 1 - prog(now, fireAt, 110, 40) : 1 - clamp(cz * 1.8, 0, 1);
        icons.setAttribute("opacity", f1(lp * gone)); mid.setAttribute("opacity", f1(lp * gone)); sc.setAttribute("opacity", f1(fireAt ? 1 - prog(now, fireAt, 50, 185) : 1));
        [...icons.children].forEach((c, i) => { const s = sp[i]; if (!s) return; s.to(i === E.hl ? 1 : 0); s.step(dt); const k = Math.round(E.ang(i) / TAU * N) % N, ride = clamp(((r[(k + 3) % N] + r[(k + N - 3) % N]) / 2 - BASE) * .5, -26, 34), [x, y] = pol(Math.max(20, lerp(RI * .7, RI, lp) + ride), E.ang(i)); c.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) scale(${(1 + .13 * s.x).toFixed(3)})`); });
      },
    };
  },
  settings(S, F) {
    const c = S.cur && S.cur.n, nav = [["menu", "Menu"], ["keys", "Shortcut"], ["look", "Look"], ["behave", "Behaviour"]], pg = nav.some((n) => n[0] === S.page) ? S.page : "menu";
    const body = {
      menu: () => `<div class="mm"><div class="ls" data-scroll>${nodes().map(({ n, d }) => `<button data-pick="${n.id}" class="${n === c ? "on" : ""}" style="margin-left:${d * 24}px">${icon(n.icon, 18, 1.9)}<span data-label="${n.id}">${esc(n.label)}</span></button>`).join("")}<div class="add"><button data-act="add">${icon("Plus", 16, 2)}Item</button><button data-act="addf">${icon("Plus", 16, 2)}Folder</button></div></div><div class="ed">${c ? `<div data-preview=".95" class="pv"></div><label>Name<input data-edit="label" value="${esc(c.label)}"></label><p>${isF(c) ? sub(c) : c.does}</p><div class="mv"><button data-act="up">Move up</button><button data-act="down">Move down</button><button data-act="del">Delete</button></div>` : "<p>Nothing here yet. Add your first item.</p>"}</div></div>`,
      keys: () => `<div class="rw"><b>Opens the ring</b>${F.keys()}</div><p>Click it, then press the keys you want. Other programs stop receiving that shortcut while productivity.larp runs.</p>`,
      look: () => `<div class="rw"><b>Liquid</b>${F.seg("theme", [["dark", "Oil"], ["light", "Milk"]])}</div><div class="rw"><b>Size</b>${F.range("size", 70, 130, 5, "%")}</div><div data-preview class="pv big"></div>`,
      behave: () => `<div class="rw"><b>Choose by</b>${F.seg("mode", [["hover", "Resting"], ["click", "Clicking"]])}</div>${S.mode === "hover" ? `<div class="rw"><b>Rest time</b>${F.range("dwell", 150, 800, 10, " ms")}</div>` : ""}<div class="rw"><b>Start with Windows</b>${F.toggle("startup", "Start with Windows")}</div><div class="rw"><b>Look for updates daily</b>${F.toggle("updates", "Look for updates daily")}</div>`,
    };
    return `<div class="fe"><nav><svg><path class="e-body"/><path class="edge"/></svg><h1>productivity<br>.larp</h1>${nav.map(([k, l]) => `<button data-nav="${k}" class="${k === pg ? "on" : ""}">${l}</button>`).join("")}<div class="un">${F.undo()}</div></nav><div class="bd"><h2>${nav.find((n) => n[0] === pg)[1]}</h2>${body[pg]()}</div></div>`;
  },
  /** the side bar is the same liquid: its edge swells towards the selected page */
  afterSettings(host) {
    const M = 90, st = (DESIGN.edge = DESIGN.edge || { x: new Float32Array(M), v: new Float32Array(M), y: null, run: 0 }), nav = host.querySelector("nav"), on = nav.querySelector(".on"), H = nav.offsetHeight, ty = on.offsetTop + on.offsetHeight / 2, run = ++st.run; let last = performance.now();
    const body = nav.querySelector(".e-body"), edge = nav.querySelector(".edge");
    const go = (now) => {
      if (run !== st.run || !nav.isConnected) return; const dt = Math.min(.03, (now - last) / 1000); last = now; let e = 0, s = Math.max(1, Math.ceil(dt / .004)); const h = dt / s, T = (i) => 30 * Math.exp(-Math.pow((i / (M - 1) * H - ty) / 36, 2)); const first = st.y === null || RM; st.y = ty;
      if (first) for (let i = 0; i < M; i++) { st.x[i] = T(i); st.v[i] = 0; }
      while (s--) { for (let i = 0; i < M; i++) st.v[i] += (420 * (T(i) - st.x[i]) - 17 * st.v[i] + 5200 * ((st.x[i + 1] ?? st.x[i]) + (st.x[i - 1] ?? st.x[i]) - 2 * st.x[i])) * h; for (let i = 0; i < M; i++) { st.x[i] += st.v[i] * h; e += Math.abs(st.v[i]); } }
      let d = ""; for (let i = 0; i < M; i++) d += `${i ? "L" : "M"}${f1(200 + st.x[i])} ${f1(i / (M - 1) * H)}`; body.setAttribute("d", d + `L0 ${H}L0 0Z`); edge.setAttribute("d", d.replace(/([ML])([\d.-]+)/g, (_, a, b) => a + f1(+b - 5)));
      if (e > 4 || first) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  },
};
