/* 05 Fan. Paint cards. A folder doesn't replace the ring, it opens outside it: outwards is deeper, inwards is back. */
const HUE = [78, 28, 255, 150, 330, 195, 55, 290, 120, 10, 225, 100], CHR = [.13, .13, .11, .1, .1, .085, .13, .1, .12, .12, .09, .11];
const paint = (h, c, step, on) => S.theme === "dark" ? `oklch(${on ? .53 : .345 + step * .03} ${on ? c * 1.15 : c * .62} ${h})` : `oklch(${on ? .74 : .86 + step * .018} ${on ? c * 1.25 : c * (1 - step * .13)} ${h})`;
const cardFont = (s) => `600 ${s}px Bricolage`;
const DESIGN = {
  meta: { no: "05", name: "Fan", theme: "light", autoR: 90, autoNoEnter: true, flatPreview: true, noFolderHover: true,
    autoTail: async (E, mv, wait, idle) => { const at = (d, i) => { const [r, a] = E.D.where(d, i), p = pol(r, a); return [E.cx + E.ox + p[0], E.cy + E.oy + p[1]]; }; for (const [d, i] of [[1, 2], [1, 1], [1, 0], [2, 0], [2, 1], [2, 2]]) { if (!idle() || !E.isOpen) return; await mv(...at(d, i), 260); await wait(300); } } },
  make(E) {
    const B = [[47, 136], [141, 213], [218, 284]]; let rings, hub, sel = [], fan = [], t0 = 0, closing = 0, fireAt = 0, sc, root = [], errAt = -1e9, key = "";
    const item = (n) => ({ kind: "node", node: n, label: n.label, icon: n.icon, folder: isF(n), sub: sub(n) });
    const kids = (n) => n.children.length ? n.children.map(item) : [{ kind: "add", label: "Add items", icon: "Plus", sub: "Empty folder" }];
    const depthOf = (l) => l.reduce((m, n) => Math.max(m, isF(n) ? 1 + depthOf(n.children) : 1), 1);
    const step = (n, d) => Math.min(d === 1 ? .46 : .37, TAU * .96 / n);
    /** the levels that are visible now, from the current selection */
    const plan = () => {
      const out = [{ items: root, a0: -Math.PI / root.length, st: TAU / root.length, d: 0 }]; let par = root[sel[0]], pa = par ? E.ang(sel[0], root.length) : 0;
      for (let d = 1; d < 3 && par && par.folder; d++) { const it = kids(par.node), st = step(it.length, d); out.push({ items: it, st, a0: pa - st * it.length / 2, d }); const s = sel[d]; par = s == null ? null : it[s]; pa = s == null ? 0 : out[d].a0 + st * (s + .5); }
      return out;
    };
    const sync = () => {
      const p = plan(), d = Math.max(0, sel.length - 1); E.items = p[Math.min(d, p.length - 1)].items; E.path = sel.slice(0, -1).map((s, i) => p[i].items[s].node);
      const seen = new Set(); p.forEach((lv) => { const id = lv.d + ":" + sel.slice(0, lv.d).join("."); seen.add(id); let f = fan.find((x) => x.id === id); if (!f) { f = { id, ...lv, open: new Spring(lv.d ? 0 : 1, 620, 40), pull: lv.items.map(() => new Spring(0, 1200, 46)), g: el("g", {}, rings) }; fan.push(f); draw(f); } Object.assign(f, { a0: lv.a0 }); f.open.to(1); f.dead = false; });
      fan.forEach((f) => { if (!seen.has(f.id)) { f.dead = true; f.open.to(0); f.open.k = 1500; f.open.c = 80; } }); face();
    };
    const hue = (i0) => { const n = root[i0] && root[i0].node, j = n ? S.menu.indexOf(n) : 9; return [HUE[j % 12], CHR[j % 12]]; };
    const draw = (f) => {
      const [r0, r1] = B[f.d], w = f.st * (r0 + r1) / 2 - 5, sz = f.d === 2 ? 12.5 : 13.5;
      f.g.innerHTML = f.items.map((it, i) => { const c = hue(f.d ? +f.id.split(":")[1].split(".")[0] : i), ls = w > 48 ? wrap(it.label, Math.min(w, 92), cardFont(sz), 2) : [], tall = r1 - r0 < 75, y = ls.length ? -(ls.length * sz * 1.1) / 2 - 3 : 0;
        return `<g class="c" data-c="${c}"><path class="sh"/><path class="p"/>${it.folder ? '<path class="st"/>' : ""}<path class="dw"/><g class="in"><g transform="translate(0 ${f1(y)})">${iconG(it.icon, tall ? 19 : 22, 1.8)}</g><text text-anchor="middle" style="font-size:${sz}px">${lines(ls, y + (tall ? 24 : 27), sz, 1.08)}</text></g></g>`; }).join("");
      f.on = -2;
    };
    const cur = () => { const p = plan(), d = sel.length - 1; return d >= 0 && p[d] ? p[d].items[sel[d]] : null; };
    const face = () => {
      const it = cur(), T = (s, z, n = 2) => wrap(s, 70, cardFont(z), n); let h;
      if (E.err) h = `<text class="er" text-anchor="middle">${lines(T("Didn’t open", 14), -2, 14)}</text><g class="why" transform="translate(0 56)"><rect x="${-(textW(E.err, cardFont(13.5)) + 24) / 2}" y="-15" width="${textW(E.err, cardFont(13.5)) + 24}" height="30" rx="6"/><text text-anchor="middle" y="5">${esc(E.err)}</text></g>`;
      else if (it) { const ls = T(it.label, 14), y = 5 - (ls.length - 1) * 8; h = `<text text-anchor="middle">${lines(ls, y, 14)}</text>`; }
      else h = `<g>${iconG("X", 19, 2)}</g>`;
      if (hub._h !== h) hub.querySelector(".t").innerHTML = hub._h = h;
    };
    const pick = (s) => { const k = s.join("."); if (k === key) return; key = k; sel = s; sync(); E.hl = -1; };
    const inFan = (lv, a, slack) => { const m = lv.a0 + lv.st * lv.items.length / 2, x = near(a, m); const i = Math.floor((x - lv.a0) / lv.st); return i >= 0 && i < lv.items.length ? i : Math.abs(x - m) < lv.st * lv.items.length / 2 + slack ? clamp(i, 0, lv.items.length - 1) : null; };
    const D = {
      inner: 42, get extent() { return B[Math.min(3, depthOf(S.menu)) - 1][1]; }, capacity: 12, closeMs: 120, fireMs: 210,
      where: (d, i) => { const p = plan()[d]; if (!p) return [(B[0][0] + B[0][1]) / 2, 0]; return [(B[d][0] + B[d][1]) / 2, p.a0 + p.st * (Math.min(i, p.items.length - 1) + .5)]; },
      init() { sc = el("g", {}, E.g); rings = el("g", {}, sc); hub = el("g", { class: "v-hub" }, sc); hub.innerHTML = `<circle r="41"/><g class="t"></g>`; },
      open(t) { t0 = t; closing = fireAt = 0; root = E.path.length ? root : E.items; if (E.embed) { const c = []; let q = S.cur; while (q) { c.unshift(q); q = q.p && find(q.p.id); } sel = c.map(({ n, l }) => l.indexOf(n)).slice(0, 3); } else sel = []; root = S.menu.length <= 12 ? S.menu.map(item) : root; key = sel.join("."); rings.innerHTML = ""; fan = []; sync(); if (E.embed) fan.forEach((f) => f.open.snap(1)); if (sel.length) E.hl = sel[sel.length - 1]; },
      hit(dx, dy) {
        const r = Math.hypot(dx, dy), a = angOf(dx, dy); if (r < 42) { pick([]); return null; }
        const p = plan(); let s = [];
        const r0i = () => Math.floor(((a + Math.PI / root.length) % TAU) / (TAU / root.length)) % root.length;
        // nearest band wins; a direction with no card there falls back to the ring inside it, so there is always an answer
        if (r > B[1][1] + 2 && p[2]) { const i = inFan(p[2], a, .2); if (i !== null) s = [sel[0], sel[1], i]; }
        if (!s.length && r > B[0][1] + 2 && p[1]) { const i = inFan(p[1], a, .12); if (i !== null) s = [sel[0], i]; }
        if (!s.length) s = [r0i()];
        pick(s); return s[s.length - 1];
      },
      highlight(i) { if (!sel.length && i !== null && i >= 0) sel = [i]; if (sel.length && E.hl !== null && E.hl >= 0) { sel[sel.length - 1] = E.hl; key = sel.join("."); } sync(); },
      enter(i) { E.dwellOff = true; if (E.source === "keys" || S.mode === "click" && E.source !== "pointer") { sel = [...sel, 0]; key = sel.join("."); sync(); E.hl = 0; E.rest = 0; } return true; },
      goBack() { if (sel.length > 1) { sel = sel.slice(0, -1); key = sel.join("."); sync(); E.hl = sel[sel.length - 1]; E.rest = 0; return true; } return true; },
      step(k, d) { if (!sel.length) { sel = [d > 0 ? 0 : root.length - 1]; key = sel.join("."); sync(); E.hl = sel[0]; return true; } if (k === "ArrowUp") { const it = cur(); if (it.folder && sel.length < 3) D.enter(); return true; } if (k === "ArrowDown") { D.goBack(); return true; } },
      level(d, a, o, t) { root = E.items; sel = []; key = ""; rings.innerHTML = ""; fan = []; sync(); },
      fire(i, t) { fireAt = t; }, close(t) { closing = t; }, error() { errAt = performance.now(); face(); },
      frame(now, dt) {
        const p = ease.out5(prog(now, t0, 190)), out = closing ? ease.io(prog(now, closing, 110)) : 0, fz = fireAt ? prog(now, fireAt, 190) : 0;
        sc.setAttribute("opacity", f1(clamp(prog(now, t0, 60) + .3, 0, 1) * (1 - out)));
        const sweep = lerp(.35, 1, p) * (1 - out * .5);
        fan = fan.filter((f) => { f.open.step(dt); if (f.dead && f.open.x < .04) { f.g.remove(); return false; } return true; });
        for (const f of fan) {
          const last = sel.length - 1, on = f.dead ? -1 : sel[f.d] ?? -1, tip = f.d === last && !f.dead, o = clamp(f.open.x, 0, 1.15), [r0, r1] = B[f.d], n = f.items.length, mid = f.a0 + f.st * n / 2;
          const kidsG = f.g.children; f.g.style.opacity = clamp(o * 1.6, 0, 1) * (fireAt ? 1 - fz : 1);
          for (let i = 0; i < n; i++) {
            const g = kidsG[i], c = g._c || (g._c = { sh: g.querySelector(".sh"), p: g.querySelector(".p"), st: g.querySelector(".st"), dw: g.querySelector(".dw"), in: g.querySelector(".in"), h: g.dataset.c.split(",").map(Number) }), s = f.pull[i], is = i === on;
            s.to(is ? 1 : 0); s.step(dt);
            const k = f.d ? o : sweep, ai = f.d ? lerp(mid, f.a0 + f.st * (i + .5), k) : E.ang(i, root.length) * k, push = 7 * s.x + (is && tip ? 9 * E.dwell + 46 * ease.out(fz) : 0) + (is && tip && now - errAt < 300 && !RM ? Math.sin((now - errAt) / 20) * 4 : 0) - (f.d ? (1 - o) * 26 : 0), [px, py] = pol(push, ai);
            const w = f.st * (f.d ? 1 : 1), d = sector(r0, r1, ai - w / 2, ai + w / 2, 7, 3); c.p.setAttribute("d", d); c.sh.setAttribute("d", d); g.setAttribute("transform", `translate(${f1(px)} ${f1(py)})`);
            if (is && fireAt && tip) f.g.style.opacity = 1, g.style.opacity = 1 - fz * fz; else if (fireAt) g.style.opacity = 1 - prog(now, fireAt, 90);
            const m = pol((r0 + r1) / 2, ai); c.in.setAttribute("transform", `translate(${f1(m[0])} ${f1(m[1])})`);
            const fillKey = is + S.theme; if (c.fk !== fillKey) { c.fk = fillKey; g.classList.toggle("on", is); c.p.style.fill = paint(c.h[0], c.h[1], f.d ? 1 + i * Math.min(1, 5 / n) : 0, is); }
            if (c.st) c.st.setAttribute("d", arc(r1 - 5, ai - Math.min(w * .28, .2), ai + Math.min(w * .28, .2)));
            c.dw.setAttribute("d", is && tip && E.dwell > .02 && !f.items[i].folder ? arc(r1 - 5, ai - (w / 2 - .06) * E.dwell, ai + (w / 2 - .06) * E.dwell) : "");
          }
          if (f.on !== on && on >= 0) { /* raise the pulled card without re-ordering the list */ f.on = on; }
        }
        hub.setAttribute("transform", `scale(${lerp(.8, 1, p).toFixed(3)})`);
      },
      retheme() { },
    };
    return D;
  },
  settings(S, F) {
    const c = S.cur && S.cur.n, chip = (n, h, k, step) => `<button data-pick="${n.id}" class="${n === c ? "on" : ""} ${isF(n) ? "fo" : ""}" style="background:${paint(HUE[h % 12], CHR[h % 12], step, n === c)}">${icon(n.icon, k ? 17 : 24, 1.8)}<span data-label="${n.id}">${esc(n.label)}</span></button>`;
    const col = (n, i) => `<div class="col">${chip(n, i, 0, 0)}${isF(n) ? n.children.map((k, j) => chip(k, i, 1, 1 + j * .8) + (isF(k) ? k.children.map((g, m) => `<div class="g">${chip(g, i, 2, 2 + m * .8)}</div>`).join("") : "")).join("") + `<button class="ad" data-pick="${n.id}" data-act="none">${n.children.length ? "" : "Empty folder"}</button>` : ""}</div>`;
    const pg = S.page === "look" || S.page === "behave" || S.page === "keys" ? "set" : "menu";
    return `<div class="fs"><header><h1>productivity.larp</h1><nav><button data-nav="menu" class="${pg === "menu" ? "on" : ""}">Cards</button><button data-nav="look" class="${pg === "set" ? "on" : ""}">Ring and shortcut</button></nav><i></i>${pg === "menu" ? `<button data-act="add">${icon("Plus", 16, 2)}Item</button><button data-act="addf">${icon("Plus", 16, 2)}Folder</button>` : ""}${F.undo()}</header>
    ${pg === "menu" ? `<div class="rack" data-scroll>${S.menu.map(col).join("")}</div><div class="tray">${c ? `<div class="sw" style="background:${paint(HUE[S.menu.indexOf(rootOf(S.cur)) % 12], CHR[S.menu.indexOf(rootOf(S.cur)) % 12], 0, true)}">${icon(c.icon, 34, 1.6)}</div><label>Name<input data-edit="label" value="${esc(c.label)}"></label><div class="d"><span>Does</span><p>${isF(c) ? (c.children.length ? `Fans out ${c.children.length} cards` : "Empty folder. Add an item to fill it.") : c.does}</p></div><button data-act="up" aria-label="Move back">${icon("ArrowLeft", 18, 2)}</button><button data-act="down" aria-label="Move on">${icon("ArrowRight", 18, 2)}</button><button data-act="del" aria-label="Delete">${icon("Trash2", 18, 2)}</button>` : "<p>No cards yet. Add your first item.</p>"}</div>`
        : `<div class="lk"><div data-preview class="pv"></div><div class="sheet"><div><b>Shortcut</b>${F.keys()}</div><div><b>Choose by</b>${F.seg("mode", [["hover", "Resting"], ["click", "Clicking"]])}</div>${S.mode === "hover" ? `<div><b>Rest time</b>${F.range("dwell", 150, 800, 10, " ms")}</div>` : ""}<div><b>Ring size</b>${F.range("size", 70, 130, 5, "%")}</div><div><b>Card stock</b>${F.seg("theme", [["light", "Light"], ["dark", "Dark"]])}</div><div><b>Start with Windows</b>${F.toggle("startup", "Start with Windows")}</div><div><b>Look for updates daily</b>${F.toggle("updates", "Look for updates daily")}</div></div></div>`}</div>`;
  },
};
const rootOf = (x) => { while (x.p) x = find(x.p.id); return x.n; };
