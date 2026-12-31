/* 02 Detent. A machined selector: a collar that snaps between positions, keys that light up, a needle you can feel. */
const DESIGN = {
  meta: { no: "02", name: "Detent", theme: "light", autoR: 110, sound: true },
  make(E) {
    const RK = 122, RP = 200, RC = 70; let plate, ticks, leds, keys, oldk, collar, cap, need, na, press, spin, t0 = 0, lt = 0, oldSpin = 0, closing = 0, fireAt = 0, pr = [], kr = 27, errAt = -1e9, sc, ac;
    const click = (f = 1900, v = .05) => { if (!S.sound || E.embed) return; ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "square"; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .022); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .03); };
    const keyset = () => {
      const n = E.items.length; kr = Math.min(26, TAU * RK / n / 2 - 5); pr = E.items.map(() => new Spring(0, 1400, 48));
      return E.items.map((it, i) => { const [x, y] = pol(n < 10 ? RK + 8 : RK + 8, E.ang(i)), room = Math.min(90, TAU * 150 / n - 6), big = kr > 23;
        return `<g class="d-key" data-i="${i}" transform="translate(${f1(x)} ${f1(y)})"><circle class="d-well" r="${kr + 2.5}"/><g class="d-cap"><circle class="d-skirt" r="${kr}" cy="2.5"/><circle class="d-top" r="${kr}"/>${it.folder ? `<circle class="d-fold" r="${kr - 3.5}"/>` : ""}<g>${iconG(it.icon, big ? 22 : 19, 1.75)}</g></g>${n < 10 ? `<text class="d-lb" text-anchor="middle" y="${kr + 16}">${esc(cut(it.label, room, "500 13px 'Barlow Semi'"))}</text>` : ""}</g>`; }).join("");
    };
    const legend = () => {
      const n = E.items.length, it = E.items[E.hl], T = (s, w, sz) => wrap(s, w, `600 ${sz}px 'Barlow Semi'`, 2);
      if (E.err) { cap.innerHTML = `<text class="d-t er" text-anchor="middle">${lines(["Didn’t open"], -5, 17)}</text><text class="d-s" text-anchor="middle">${lines(T(E.err, 84, 12.5), 12, 12.5)}</text>`; return; }
      if (it) { const ls = T(it.label, 88, 19), y = ls.length > 1 ? -9 : 0; cap.innerHTML = `<text class="d-t" text-anchor="middle">${lines(ls, y, 19, 1)}</text><text class="d-s" text-anchor="middle">${lines(T(it.sub, 86, 12.5), y + ls.length * 19 - 2, 12.5)}</text>`; return; }
      if (E.folder) { cap.innerHTML = `<g class="d-s" transform="translate(0 -17)">${iconG("ArrowLeft", 18, 2)}</g><text class="d-t" text-anchor="middle">${lines([cut(E.folder.label, 88, "600 19px 'Barlow Semi'")], 10, 19)}</text>${E.folder.children.length ? "" : `<text class="d-s" text-anchor="middle" y="27">Empty</text>`}`; return; }
      cap.innerHTML = `<g class="d-s">${iconG("X", 20, 2)}</g>`;
    };
    const build = () => {
      keys.innerHTML = keyset(); const n = E.items.length;
      ticks.innerHTML = Array.from({ length: n * Math.max(3, Math.round(48 / n)) }, (_, k, m = Math.max(3, Math.round(48 / n))) => { const a = TAU * k / (n * m), big = k % m === 0, [x0, y0] = pol(RC + 5, a), [x1, y1] = pol(RC + (big ? 13 : 9), a); return `<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}" class="${big ? "b" : ""}"/>`; }).join("");
      const m = 48; leds.innerHTML = Array.from({ length: m }, (_, k) => { const [x, y] = pol(RP - 9, TAU * k / m); return `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.7"/>`; }).join("");
      light(); legend();
    };
    const light = () => keys.querySelectorAll(".d-key").forEach((k, i) => { k.classList.toggle("on", i === E.hl); k.classList.toggle("er", !!E.err && i === E.hl); });
    return {
      inner: 54, extent: RP + 6, capacity: 12, closeMs: 110, fireMs: 230,
      init() {
        na = new Spring(0, 1500, 44); press = new Spring(0, 1800, 50); spin = new Spring(0, 420, 32); sc = el("g", {}, E.g);
        plate = el("g", { class: "d-plate" }, sc); plate.innerHTML = `<circle r="${RP}" class="d-body"/><circle r="${RP - 1}" class="d-lip"/><circle r="${RP - 18}" class="d-floor"/>`;
        leds = el("g", { class: "d-leds" }, sc); ticks = el("g", { class: "d-ticks" }, sc); oldk = el("g", {}, sc); keys = el("g", {}, sc);
        collar = el("g", {}, sc);
        collar.innerHTML = `<circle r="${RC}" class="d-cshadow" cy="3"/><circle r="${RC}" class="d-collar"/>${Array.from({ length: 60 }, (_, k) => { const [a, b] = pol(RC - 1, TAU * k / 60), [c, d] = pol(RC - 6, TAU * k / 60); return `<line class="d-grip" x1="${f1(a)}" y1="${f1(b)}" x2="${f1(c)}" y2="${f1(d)}"/>`; }).join("")}`;
        need = el("path", { d: `M-5.5 ${-(RC - 11)}L0 ${-(RC + 1)}L5.5 ${-(RC - 11)}Z`, class: "d-need" }, collar);
        const face = el("g", {}, sc); face.innerHTML = `<circle r="${RC - 13}" class="d-face"/>`; cap = el("g", {}, face); this.face = face;
      },
      open(t) { t0 = t; lt = t - 1e4; closing = 0; fireAt = 0; spin.snap(0); oldk.innerHTML = ""; na.snap(RM ? 0 : -.5); na.to(0); build(); },
      highlight(i) { if (i !== null) { na.to(near(E.ang(i), na.t)); click(); } light(); legend(); },
      level(dir, a, o, t) { oldk.innerHTML = keys.innerHTML; lt = t; oldSpin = dir === "out" ? 1 : -1; spin.snap(RM ? 0 : -oldSpin * .55); spin.to(0); na.to(near(0, na.t)); press.v = 26; build(); click(900, .08); },
      fire(i, t) { fireAt = t; click(700, .1); }, error() { errAt = performance.now(); light(); legend(); click(220, .08); }, close(t) { closing = t; },
      frame(now, dt) {
        // the needle leans a little towards the real pointer before it lets go of a position
        let give = 0; if (E.hl !== null && E.source === "pointer" && !RM) { const step = TAU / E.items.length, off = near(angOf(E.dx || 0, E.dy || -1), 0) - near(E.ang(E.hl), 0); give = (near(off, 0) / step) * .22 * step; }
        const n1 = E.items.length, base = na.t; na.t = base + give; na.step(dt); na.t = base; press.step(dt); spin.step(dt);
        const shake = now - errAt < 320 && !RM ? Math.sin((now - errAt) / 24) * 4 * (1 - (now - errAt) / 320) / 60 : 0;
        const p = ease.out5(prog(now, t0, 160)), out = closing ? prog(now, closing, 100) : fireAt ? prog(now, fireAt, 90, 130) : 0;
        sc.setAttribute("transform", `scale(${(lerp(.93, 1, p) - .03 * out).toFixed(3)})`); sc.setAttribute("opacity", f1(lerp(.45, 1, p) * (1 - out)));
        collar.setAttribute("transform", `rotate(${((na.x + shake) * 360 / TAU).toFixed(2)})`);
        const fp = clamp((now - fireAt) / 130, 0, 1), dn = fp < 1 ? Math.sin(fp * Math.PI) : 0;
        this.face.setAttribute("transform", `scale(${(1 - .05 * dn - press.x * .05).toFixed(3)})`);
        const l = prog(now, lt, 150); keys.setAttribute("transform", `rotate(${(spin.x * 360 / TAU).toFixed(2)})`); keys.setAttribute("opacity", f1(lerp(.25, 1, l)));
        keys.querySelectorAll(".d-key").forEach((k, i) => { const [x, y] = pol(n1 < 10 ? RK + 8 : RK + 8, E.ang(i)); k.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) rotate(${(-spin.x * 360 / TAU).toFixed(2)})`); });
        if (l < 1) { oldk.setAttribute("opacity", f1((1 - l * 1.8) > 0 ? 1 - l * 1.8 : 0)); oldk.setAttribute("transform", `rotate(${oldSpin * 30 * l})`); } else if (oldk.firstChild) oldk.innerHTML = "";
        keys.querySelectorAll(".d-cap").forEach((k, i) => { const s = pr[i]; if (!s) return; s.to(i === E.hl ? (fp < 1 ? 1.7 : 1) : 0); s.step(dt); k.setAttribute("transform", `translate(0 ${f1(s.x * 2)})`); });
        // LEDs run outwards from the chosen key: when both arms meet its edges, it goes
        const n = E.items.length, dw = fireAt > 0 ? 1 : E.dwell, half = TAU / n / 2; let k = 0; const base2 = E.hl === null ? null : E.ang(E.hl);
        for (const c of leds.children) { const a = TAU * k++ / 48, d = base2 === null ? 9 : Math.abs(near(a - base2, 0)); c.setAttribute("class", d < .02 + half * .96 * Math.max(.16, dw) ? (E.err ? "er" : "on") : ""); }
      },
    };
  },
  onRange(host, k) { const r = k === "size" ? (S.size - 70) / 60 : (S.dwell - 150) / 650; const n = host.querySelector(`[data-knob="${k}"] g`); if (n) n.setAttribute("transform", `rotate(${-135 + 270 * r})`); },
  settings(S, F) {
    const c = S.cur && S.cur.n, lvl = S.cur ? S.cur.l : S.menu, par = S.cur && S.cur.p;
    const knob = (k, r, label, min, max, step, unit) => `<div class="kn"><label data-knob="${k}"><svg width="92" height="92" viewBox="-46 -46 92 92">${Array.from({ length: 11 }, (_, i) => { const a = (-135 + 27 * i) * TAU / 360, [x, y] = pol(38, a), [x2, y2] = pol(43, a); return `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x2)}" y2="${f1(y2)}"/>`; }).join("")}<circle class="ks" r="31" cy="3"/><circle class="kb" r="31"/><g transform="rotate(${-135 + 270 * r})"><path d="M0 -27V-15"/></g></svg>${F.range(k, min, max, step, unit)}</label><b>${label}</b></div>`;
    return `<div class="dv"><header><h1>productivity.larp</h1><span class="lcd">${S.recording ? "Press the new shortcut" : `${S.menu.length} on the ring. Changes are live.`}</span>${F.undo()}</header>
    <div class="mods"><section class="m-ring"><div data-preview class="pv"></div></section>
    <section class="m-ed"><div class="crumb">${par ? `<button data-pick="${par.id}">${icon("ArrowLeft", 16, 2)}${esc(par.label)}</button>` : "<span>Main ring</span>"}<i></i><button data-act="add">${icon("Plus", 16, 2)}Item</button><button data-act="addf">${icon("Plus", 16, 2)}Folder</button></div>
      <div class="keysrow" data-scroll>${lvl.map((n) => `<button class="kc ${n === c ? "on" : ""} ${isF(n) ? "fo" : ""}" data-pick="${n.id}"><i>${icon(n.icon, 22)}</i><span data-label="${n.id}">${esc(n.label)}</span></button>`).join("")}</div>
      ${c ? `<div class="slot"><label>Name<input data-edit="label" value="${esc(c.label)}"></label><div>Does<p>${isF(c) ? (c.children.length ? `Opens a ring of ${c.children.length}` : "Opens an empty ring") : c.does}${isF(c) && c.children.length ? ` <button class="in" data-pick="${c.children[0].id}">Look inside</button>` : ""}</p></div><div class="mv"><button data-act="up" aria-label="Move back one place">${icon("ArrowLeft", 18, 2)}</button><button data-act="down" aria-label="Move on one place">${icon("ArrowRight", 18, 2)}</button><button data-act="del" aria-label="Delete">${icon("Trash2", 18, 2)}</button></div></div>` : `<p>The ring is empty. Add your first item.</p>`}</section>
    <section class="m-kn">${knob("size", (S.size - 70) / 60, "Ring size", 70, 130, 5, "%")}${knob("dwell", (S.dwell - 150) / 650, "Rest time", 150, 800, 10, " ms")}
      <div class="sw"><b>Choose by</b>${F.seg("mode", [["hover", "Resting"], ["click", "Clicking"]])}<b>Finish</b>${F.seg("theme", [["light", "Bone"], ["dark", "Graphite"]])}</div>
      <div class="sw"><b>Shortcut</b>${F.keys()}<b>Start with Windows</b>${F.toggle("startup", "Start with Windows")}</div></section></div></div>`;
  },
};
