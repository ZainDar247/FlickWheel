/* 19 Mobile. A hanging sculpture of painted metal. It tips towards your pointer, and a weight slides down the wire until it tips over. */
const DESIGN = {
  meta: { no: "19", name: "Mobile", theme: "light", autoR: 140 },
  make(E) {
    const RP = 140; let sc, wires, pcs, hub, ball, t0 = 0, lt = -1e9, closing = 0, fireAt = 0, fi = 0, errAt = -1e9, ar = [], ks = 1;
    const tx = new Spring(0, 90, 7), ty = new Spring(0, 90, 7), rr = new Spring(0, 190, 15);
    const build = () => { const n = E.items.length, nm = n < 10, d = E.path.length; ks = Math.min(1.04, RP * Math.sin(Math.PI / Math.max(4, n)) * .9 / 41); ar = E.items.map((_, i) => ({ w: new Spring(0, 130, 5.5), s: new Spring(1, 420, 20), i })); wires.innerHTML = E.items.map(() => `<path class="wo"/><path class="wi"/>`).join(""); pcs.innerHTML = E.items.map((it, i) => `<g class="pc ${paint(i, d)}"><g class="sd"><path d="${LEAF[i % 4]}"/></g><path class="sh" d="${LEAF[i % 4]}"/>${it.folder ? `<g class="kid"><path d="M-17 0H17" class="wi"/>${[-17, 0, 17].map((x, j) => `<path d="M${x} 0V6" class="wi"/><circle cx="${x}" cy="10" r="5.2" class="${PAINT[(j * 2 + i) % 5]}"/>`).join("")}</g>` : ""}<g class="c"><g transform="translate(0 ${nm ? -8 : 0})">${iconG(it.icon, nm ? 23 : 26, 1.9)}</g>${nm ? `<text text-anchor="middle" y="17">${esc(cut(it.label, 68, "600 13px Jost"))}</text>` : ""}</g></g>`).join(""); mark(); say(); };
    const mark = () => [...pcs.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
    const say = () => { hub.querySelector(".t").innerHTML = words(E, 84, "Jost", 17, 12.5, { err: "Off balance" }); };
    return {
      inner: 52, extent: 196, capacity: 12, closeMs: 140, fireMs: 380,
      init() { sc = el("g", {}, E.g); sc.innerHTML = `<g class="ws"></g><circle class="bl" r="8"/><g class="ps"></g><g class="hu"><circle r="52" class="sd" cy="6"/><circle r="52" class="hf"/><g class="t"></g></g>`; wires = sc.querySelector(".ws"); pcs = sc.querySelector(".ps"); hub = sc.querySelector(".hu"); ball = sc.querySelector(".bl"); },
      open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; build(); const old = E.embed || performance.now() - t > 5e3 || RM; rr.snap(old ? 1 : .35); rr.to(1); tx.snap(0); ty.snap(0); if (!old) tx.v = 2; },
      highlight(i, prev) { mark(); say(); if (i !== null) { ar.forEach((q, j) => { if (!RM) q.w.v += j === i ? 2.2 : (rnd(j + i) - .5) * 1.6; }); beep(E, 500 + 70 * i, 260, "sine", .04); } },
      fire(i, t) { fireAt = t; fi = i; beep(E, 300, 300, "triangle", .07, 90); }, close(t) { closing = t; }, error(i) { errAt = performance.now(); if (!RM) { ar[i].w.v += 16; tx.v += 5; } say(); },
      level(d, a, o, t) { lt = t; build(); rr.snap(d === "out" ? 1.35 : .1); rr.to(1); const [x, y] = pol(4, a); if (!RM) { ty.v += x; tx.v -= y; } },
      frame(now, dt) {
        const A = aim(E, 120), k = E.hl === null ? 0 : fireAt ? 1 : E.dwell, s = RM ? 0 : now / 1000, out = closing ? ease.io(prog(now, closing, 130)) : 0, p = ease.out(prog(now, t0, 130)); if (A) { const m = Math.max(1, Math.hypot(...A) / 150); ty.to(A[0] / 150 / m * .3); tx.to(-A[1] / 150 / m * .3); } else { ty.to(.03 * Math.sin(s * .9)); tx.to(.03 * Math.cos(s * .7)); } if (fireAt) { const [x, y] = pol(.34, E.ang(fi)); ty.to(-x); tx.to(y); }
        tx.step(dt); ty.step(dt); rr.step(dt); const proj = (x, y) => { const z = -(x * Math.sin(ty.x) - y * Math.sin(tx.x)), q = 1 - z / 560; return [x * Math.cos(ty.x) * q, y * Math.cos(tx.x) * q, q]; }, drop = fireAt ? prog(now, fireAt, 380) : 0, fade = fireAt ? ease.io(prog(now, fireAt, 150, 220)) : 0;
        sc.setAttribute("opacity", f1(lerp(.2, 1, p) * (1 - out) * (1 - fade))); ar.forEach((q, i) => { const a = E.ang(i) + .03 * Math.sin(s * .8 + i * 1.7), [x, y] = pol(RP * Math.max(.05, rr.x), a), b = proj(x, y), hot = i === E.hl; q.w.to(.05 * Math.sin(s + i * 2.3)); q.w.step(dt); q.s.to(hot ? 1.1 : 1); q.s.step(dt); let X = b[0], Y = b[1], R = q.w.x * 60; if (fireAt && i === fi) { Y += 700 * drop * drop; R += drop * 50; }
          const mid = proj(...pol(RP * .55 * rr.x, a + .09)), h = pol(44, a), w = `M${f1(h[0])} ${f1(h[1])}Q${f1(mid[0])} ${f1(mid[1])} ${f1(b[0])} ${f1(b[1])}`; wires.children[i * 2].setAttribute("d", w); wires.children[i * 2 + 1].setAttribute("d", w); wires.children[i * 2].style.opacity = wires.children[i * 2 + 1].style.opacity = fireAt && i === fi ? 1 - drop : 1; const z = b[2] * q.s.x * ks * clamp(rr.x, .3, 1.05); pcs.children[i].setAttribute("transform", `translate(${f1(X)} ${f1(Y)}) scale(${f1(z)})`); const r = `rotate(${f1(R)})`; for (const c of pcs.children[i].children) if (!c.classList.contains("c")) c.setAttribute("transform", c.classList.contains("sd") ? `translate(${f1(3 - ty.x * 14)} ${f1(7 + tx.x * 14)}) ${r}` : c.classList.contains("kid") ? `translate(0 36) ${r}` : r); else c.setAttribute("transform", `rotate(${f1(R * .35)})`);
          if (hot) { const t = lerp(.3, 1, k), u = 1 - t, bx = u * u * h[0] + 2 * u * t * mid[0] + t * t * b[0], by = u * u * h[1] + 2 * u * t * mid[1] + t * t * b[1]; ball.setAttribute("transform", `translate(${f1(bx)} ${f1(by)})`); } });
        ball.style.display = E.hl === null || fireAt ? "none" : ""; hub.setAttribute("transform", `translate(${f1(-ty.x * 8)} ${f1(tx.x * 8)})`);
        // the arc around the middle says how long is left, also where the wire is short
        let c = hub.querySelector(".pr"); if (!c) c = el("path", { class: "pr" }, hub); c.setAttribute("d", k > .01 ? arc(48, 0, k * TAU) : "");
      },
    };
  },
  settings: (S, F) => pagesOf(S, F),
};
