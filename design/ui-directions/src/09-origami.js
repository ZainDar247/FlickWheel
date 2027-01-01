/* 09 Origami. Folded paper: petals open from the centre, and resting folds the tip over until it is done. */
const DESIGN = {
  meta: { no: "09", name: "Origami", theme: "light", autoR: 110 },
  make(E) {
    const R0 = 50, TIP = 186; let petals, hub, t0 = 0, lt = -1e9, closing = 0, fireAt = 0, fi = 0, errAt = -1e9, sp = [], sc, half = .3, rs = 150;
    const pts = (l) => l.map((p) => p.map(f1).join(" ")).join("L"), LIGHT = -Math.PI / 4;
    const geo = () => { const n = E.items.length; half = Math.min(.5, Math.PI / n * .965); rs = n > 9 ? 158 : 150; };
    const tone = (k) => (k >= 0 ? `rgba(255,255,255,${(k * .55).toFixed(3)})` : `rgba(20,16,40,${(-k * .34).toFixed(3)})`);
    const build = () => { geo(); const n = E.items.length; sp = E.items.map(() => new Spring(0, 1000, 44));
      petals.innerHTML = E.items.map((it, i) => `<g class="o-p c${i % 3} ${it.folder ? "fo" : ""}"><path class="sd"/>${it.folder ? `<path class="un"/>` : ""}<g class="bd"><path class="pa a"/><path class="sh a"/><path class="pa b"/><path class="sh b"/><path class="cr"/><path class="fl"/><path class="fs"/></g><g class="in"></g></g>`).join("");
      [...petals.children].forEach((g, i) => { const it = E.items[i], nm = n < 11, ls = nm ? wrap(it.label, Math.min(94, 2 * 122 * Math.sin(half) - 8), "700 13.5px 'Zen Maru'", 2) : []; g._c = { pa: g.querySelectorAll(".pa"), sh: g.querySelectorAll(".sh"), cr: g.querySelector(".cr"), fl: g.querySelector(".fl"), fs: g.querySelector(".fs"), sd: g.querySelector(".sd"), in: g.querySelector(".in") }; g._c.in.innerHTML = `<g transform="translate(0 ${nm ? -10 - (ls.length - 1) * 6 : 0})">${iconG(it.icon, 23, 1.9)}</g><text text-anchor="middle">${lines(ls, 19 - (ls.length - 1) * 6, 13.5, 1.05)}</text>`; }); mark(); say(); };
    const mark = () => [...petals.children].forEach((x, i) => x.classList.toggle("on", i === E.hl));
    const say = () => { const it = E.items[E.hl], T = (a, b, c = "", up) => { const l = wrap(a, 82, "700 15px 'Zen Maru'", 2), y = up ?? (l.length > 1 ? -8 : -1); hub.querySelector(".t").innerHTML = `<text class="o-t ${c}" text-anchor="middle">${lines(l, y, 15, 1.05)}</text><text class="o-s" text-anchor="middle">${lines(wrap(b, 80, "500 11.5px 'Zen Maru'", 3), y + l.length * 16 - 1, 11.5, 1.05)}</text>`; };
      if (E.err) T("Torn", E.err, "er", -11); else if (it) T(it.label, it.sub); else if (E.folder) T(E.folder.label, E.folder.children.length ? "Click to go back" : "Blank sheet"); else hub.querySelector(".t").innerHTML = `<g class="o-s">${iconG("X", 20, 2)}</g>`; };
    /** one petal, folded up by `f` (radians) and turned over at the tip from radius `cutR` outwards */
    const petal = (g, i, f, lift, cutR, a) => {
      const c = g._c, un = g.querySelector(".un"), q = Math.cos(f), sq = (r) => R0 + (r - R0) * q, w = 1, L = a - half * w, R = a + half * w, P = (r, an) => pol(sq(r), an), h = half * .97;
      const side = (s) => { const out = [pol(sq(R0), a), pol(sq(R0) / Math.cos(0), a + s * h * 1.0), P(rs, a + s * h)]; const m = (k) => { const [x0, y0] = P(rs, a + s * h), [x1, y1] = P(TIP, a); return [lerp(x0, x1, k), lerp(y0, y1, k)]; }; if (cutR >= TIP) out.push(P(TIP, a)); else { const along = rs * Math.cos(h), k = clamp((cutR - along) / (TIP - along), 0, 1); out.push(m(k)); out.push(P(cutR, a)); } return [out, m]; };
      const [l, ml] = side(-1), [r, mr] = side(1), lit = (an) => Math.cos(near(an - LIGHT, 0)), deep = .55 + .45 * lift + Math.abs(Math.sin(f)) * .5;
      c.pa[0].setAttribute("d", `M${pts(l)}Z`); c.pa[1].setAttribute("d", `M${pts(r)}Z`); c.sh[0].setAttribute("d", `M${pts(l)}Z`); c.sh[1].setAttribute("d", `M${pts(r)}Z`); c.sh[0].setAttribute("fill", tone(lit(a - 1.57) * deep * (i === E.hl ? .6 : 1))); c.sh[1].setAttribute("fill", tone(lit(a + 1.57) * deep * (i === E.hl ? .6 : 1))); c.sd.setAttribute("d", `M${pts([...l.slice(1), ...r.slice(1).reverse()])}Z`); if (un) { const P9 = (r, an) => pol(sq(r), an); un.setAttribute("d", `M${pts([P9(R0, a - h), P9(rs + 3, a - h * 1.09), P9(TIP - 12, a - h * .42), P9(TIP + 9, a + h * .1), P9(rs + 11, a + h * 1.1), P9(R0, a + h)])}Z`); }
      c.cr.setAttribute("d", `M${pts([P(R0, a), P(Math.min(cutR, TIP), a)])}`);
      if (cutR < TIP - 1) { const k = clamp((cutR - rs * Math.cos(h)) / (TIP - rs * Math.cos(h)), 0, 1), A = ml(k), B = mr(k), T = P(2 * cutR - TIP, a); c.fl.setAttribute("d", `M${pts([A, T, B])}Z`); c.fs.setAttribute("d", `M${pts([P(cutR, a), T, B])}Z`); c.fs.setAttribute("fill", tone(lit(a + 1.57) * .8)); } else { c.fl.setAttribute("d", ""); c.fs.setAttribute("d", ""); }
    };
    return {
      inner: R0 - 4, extent: TIP + 12, capacity: 12, closeMs: 130, fireMs: 300,
      init() { sc = el("g", {}, E.g); petals = el("g", {}, sc); hub = el("g", { class: "o-hub" }, sc); const pg = Array.from({ length: 8 }, (_, i) => pol(R0 + 6, TAU * (i + .5) / 8)); hub.innerHTML = `<path class="f" d="M${pts(pg)}Z"/>${pg.map((p, i) => { const q = pg[(i + 1) % 8], an = TAU * (i + 1) / 8; return `<path d="M${pts([p, q, [q[0] * .86, q[1] * .86], [p[0] * .86, p[1] * .86]])}Z" fill="${tone(Math.cos(an - LIGHT) * .7)}"/>`; }).join("")}<g class="t"></g>`; },
      open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; build(); }, highlight(i) { sp.forEach((s, k) => s.to(k === i ? 1 : 0)); mark(); say(); }, level(d, a, o, t) { lt = t; build(); }, fire(i, t) { fireAt = t; fi = i; }, close(t) { closing = t; }, error() { errAt = performance.now(); say(); },
      frame(now, dt) {
        sp.forEach((s) => s.step(dt)); const n = E.items.length, start = Math.max(t0, lt), out = closing ? prog(now, closing, 120) : 0, fz = fireAt ? prog(now, fireAt, 270) : 0; sc.setAttribute("opacity", f1(clamp(prog(now, t0, 40) + .4, 0, 1) * (1 - clamp(out * 2 - 1, 0, 1)) * (fireAt ? 1 - clamp(fz * 3 - 2, 0, 1) : 1)));
        [...petals.children].forEach((g, i) => {
          const s = sp[i] ? sp[i].x : 0, un = ease.out5(prog(now, start, 170, Math.min(70, i * 7))), fold = (1 - un) * 2.1 + ease.io(out) * 1.9 + (fireAt && i !== fi ? ease.io(clamp(fz * 2.2, 0, 1)) * 1.9 : 0), a = E.ang(i), is = i === E.hl, tip = TIP - rs * Math.cos(half * .97), dw = is ? (fireAt ? 1 : E.dwell) : 0, cutR = TIP - dw * tip * .5;
          const sk = is && now - errAt < 320 && !RM ? Math.sin((now - errAt) / 22) * 5 * (1 - (now - errAt) / 320) : 0; petal(g, i, fold, s, cutR, a); const [x, y] = pol(117, a), push = 7 * s + sk, go = fireAt && i === fi ? 150 * ease.io(clamp(fz * 1.35 - .35, 0, 1)) : 0, [px, py] = pol(push + go, a), z = 1 + .035 * s - (go ? .35 * go / 150 : 0);
          g.setAttribute("transform", `translate(${f1(px)} ${f1(py)}) scale(${z.toFixed(3)})`); g._c.in.setAttribute("transform", `translate(${f1(x)} ${f1(y)})`); g._c.in.style.opacity = clamp(1 - fold * 1.6, 0, 1); g._c.sd.setAttribute("transform", `translate(0 ${f1(2.5 + 7 * s)})`);
        });
        const on = petals.children[E.hl]; if (on && petals.lastChild !== on && !RM) on.style.zIndex = 1; const h = ease.out5(prog(now, start, 150)); hub.setAttribute("transform", `rotate(${f1((1 - h) * -45)}) scale(${((lerp(.7, 1, h)) * (1 - .4 * out)).toFixed(3)})`); hub.querySelector(".t").setAttribute("transform", `rotate(${f1((1 - h) * 45)})`);
      },
    };
  },
  settings: (S, F) => `<div class="u og"><header><h1>FlickWheel</h1><nav>${tabs(S)}</nav></header><main>${pagesOf(S, F, { modeName: "Paper", modes: ["White", "Indigo"] })}</main></div>`,
};
