/* 15 Umbra. Your pointer is the light. Everything on the slab stands up, and its shadow runs away from you. */
const DESIGN = {
  meta: { no: "15", name: "Umbra", theme: "light", autoR: 136 },
  make(E) {
    const RS = 198, RP = 136, id = "um" + uid++; let sc, sh, glow, pk, hub, flood, grow, dark, t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, pr = 42, ups = [], gx = 0, gy = 0;
    const lx = new Spring(-110, 220, 26), ly = new Spring(-170, 220, 26), h = new Spring(0, 150, 17);
    const build = () => {
      const n = E.items.length; pr = Math.min(42, RP * Math.sin(Math.PI / Math.max(4, n)) * .84); ups = E.items.map(() => new Spring(0, 500, 26));
      pk.innerHTML = E.items.map((it) => `<g class="p ${it.folder ? "fo" : ""}"><path class="wa"/><g class="to"><circle r="${f1(pr)}" class="fa"/>${it.folder ? `<circle r="${f1(pr - 4.5)}" class="st"/><circle r="${f1(pr - 9)}" class="st"/>` : ""}<circle class="su" r="0"/><g transform="translate(0 ${n < 10 ? -8 : 0})">${iconG(it.icon, n < 10 ? 21 : 22, 1.7)}</g>${n < 10 ? `<text text-anchor="middle" y="16">${esc(cut(it.label, pr * 2 - 14, "600 11.5px 'Red Hat'"))}</text>` : ""}</g></g>`).join(""); say(); mark();
    };
    const say = () => { hub.querySelector(".t").innerHTML = words(E, 80, "'Red Hat'", 15, 11.5, { err: "No light" }); };
    const mark = () => [...pk.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
    return {
      inner: 50, extent: 202, capacity: 12, closeMs: 130, fireMs: 320,
      init() {
        sc = el("g", {}, E.g); sc.innerHTML = `<defs><radialGradient id="${id}"><stop offset="0" class="g0"/><stop offset=".35" class="g1"/><stop offset="1" class="g2"/></radialGradient><clipPath id="${id}c"><circle r="${RS}"/></clipPath></defs><circle r="${RS}" cy="5" class="ed"/><circle r="${RS}" class="sl"/><g clip-path="url(#${id}c)"><circle class="gl" r="1" fill="url(#${id})"/><path class="s0"/><path class="s1"/><path class="s2"/></g><circle r="${RS - 1}" class="ri"/><g class="ps"></g><g class="hu"><path class="wa"/><g class="to"><circle r="47" class="fa"/><g class="t"></g></g></g><circle class="gw" r="0"/><circle class="dk" r="${RS}"/><circle class="fd" r="${RS}"/>`;
        const q = (s) => sc.querySelector(s); sh = [q(".s0"), q(".s1"), q(".s2")]; glow = q(".gl"); pk = q(".ps"); hub = q(".hu"); grow = q(".gw"); flood = q(".fd"); dark = q(".dk");
      },
      open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; build(); h.snap(E.embed || RM || performance.now() - t > 5e3 ? 1 : 0); h.to(1); lx.snap(-110); ly.snap(-170); },
      highlight() { mark(); say(); }, fire(i, t) { fireAt = t; h.to(0); beep(E, 520, 160, "sine", .05); }, close(t) { closing = t; h.to(0); }, error() { errAt = performance.now(); say(); },
      level(d, a, o, t) { lt = t; [gx, gy] = d === "out" ? [0, 0] : pol(RP, a); build(); h.snap(0); h.to(1); },
      frame(now, dt) {
        const A = aim(E, 176), k = E.hl === null ? 0 : fireAt ? 1 : E.dwell; if (A) { const m = Math.hypot(...A), c = Math.min(1, 236 / (m || 1)); lx.to(A[0] * c); ly.to(A[1] * c); } else { lx.to(-110); ly.to(-170); }
        lx.step(dt); ly.step(dt); h.step(dt); const L = [lx.x, ly.x], H = Math.max(0, h.x), n = E.items.length, d = ["", "", ""], out = closing ? ease.io(prog(now, closing, 120)) : fireAt ? ease.io(prog(now, fireAt, 130, 185)) : 0, p = ease.out(prog(now, t0, 110));
        const cast = (x, y, r, z) => [.5, .78, 1.05].forEach((q, j) => { const f = z * q; d[j] += hull2(x, y, r * .98, x + (x - L[0]) * f, y + (y - L[1]) * f, r * (1 + f * .55)); });
        const wall = (g, x, y, r, z) => { const s = 1 + .075 * z; g.children[0].setAttribute("d", hull2(x, y, r, x * s, y * s, r * (1 + .05 * z))); g.children[1].setAttribute("transform", `translate(${f1(x * s)} ${f1(y * s)}) scale(${(1 + .05 * z).toFixed(3)})`); };
        for (let i = 0; i < n; i++) { const u = ups[i]; u.to(i === E.hl ? 1 : 0); u.step(dt); const [x, y] = pol(RP, E.ang(i)), z = H * (1 + .9 * u.x), g = pk.children[i]; cast(x, y, pr, .36 * z); wall(g, x, y, pr, z); g.children[1].querySelector(".su").setAttribute("r", f1(i === E.hl ? pr * Math.sqrt(k) : 0)); }
        cast(0, 0, 47, .17 * H); wall(hub, 0, 0, 47, 0); sh.forEach((s, j) => s.setAttribute("d", d[j])); glow.setAttribute("transform", `translate(${f1(L[0])} ${f1(L[1])}) scale(${f1(215 + 130 * k)})`);
        const f = prog(now, lt, 190); grow.setAttribute("r", f < 1 && !RM ? f1(lerp(pr, RS, ease.out(f))) : 0); grow.setAttribute("cx", f1(gx * (1 - ease.out(f)))); grow.setAttribute("cy", f1(gy * (1 - ease.out(f)))); grow.style.opacity = f1(1 - f * f);
        flood.style.opacity = f1(fireAt ? ease.out(prog(now, fireAt, 170)) * .92 : 0); const e = now - errAt; dark.style.opacity = e < 420 && !RM ? f1(.5 * (1 - e / 420) * (Math.floor(e / 60) % 2 ? .5 : 1)) : 0;
        sc.setAttribute("opacity", f1(lerp(.3, 1, p) * (1 - out))); sc.setAttribute("transform", `scale(${f1(lerp(.96, 1, p))})`);
      },
    };
  },
  settings: (S, F) => pagesOf(S, F),
};
