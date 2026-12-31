/* 04 Headline. The middle does the talking: one word, as big as it can be, in the colour of the thing you point at. */
const PAL = [["#d5341b", "#fff"], ["#f6c12b", "#141210"], ["#2148d6", "#fff"], ["#0b7350", "#fff"], ["#f4a3bd", "#141210"], ["#ee7a22", "#141210"], ["#8ccbee", "#141210"], ["#56204f", "#fff"], ["#b9d34b", "#141210"], ["#8a4b22", "#fff"], ["#2b9a9a", "#141210"], ["#c7b8f0", "#141210"]];
/** size and width axis that make one word fill `W` */
const _fit = {};
function fitWord(s, W, maxSize) {
  if (!_fit[s]) { const v = document.createElementNS(NS, "svg"), t = el("text", {}, v); v.style.cssText = "position:absolute;visibility:hidden"; document.body.appendChild(v); t.textContent = s; const m = (w) => { t.style.cssText = `font:800 100px Archivo;font-stretch:${w}%`; return t.getComputedTextLength(); }; _fit[s] = [m(62), m(125)]; v.remove(); }
  const [a, b] = _fit[s], size = Math.min(maxSize, W * 100 / a), need = W * 100 / size, w = clamp(62 + 63 * (need - a) / Math.max(1, b - a), 62, 125); return { size, w };
}
const colOf = (n) => { const x = n && find(n.id); return x ? PAL[(x.l.indexOf(n) + x.d * 3) % PAL.length] : ["#171513", "#fff"]; };
const DESIGN = {
  meta: { no: "04", name: "Headline", theme: "dark", autoR: 100 },
  make(E) {
    const R = 116, RO = 150; let chips, base, flood, word, rim, wd, fl = [0, 0, 1], t0 = 0, lt = 0, closing = 0, fireAt = 0, from = [0, 0], cur = [0, 0], sp = [], wt = 0, id = "h" + uid++, sc, last = null, rs, errAt = 0;
    const paper = () => S.theme === "light" ? ["#fbf8f1", "#141210"] : ["#141210", "#fbf8f1"];
    const colour = (i) => { const it = E.items[i]; return it && it.node ? colOf(it.node) : paper(); };
    const chipsR = () => Math.min(21, TAU * RO / E.items.length / 2 - 3);
    const paint = (c, a) => { if (last === c[0]) return; base.setAttribute("fill", cur[0]); cur = c; last = c[0]; flood.setAttribute("fill", c[0]); from = a === null ? [0, 0] : pol(R, a); fl = [performance.now(), a === null ? R : R * 2.02]; };
    const type = (txt, detail, ink) => {
      const sp2 = txt.length > 9 ? txt.indexOf(" ") : -1, ws = sp2 > 0 ? [txt.slice(0, sp2), txt.slice(sp2 + 1)] : [txt], W = ws.length > 1 ? 158 : 184, ls = ws.map((w) => ({ ...fitWord(w, W, ws.length > 1 ? 46 : 62) })), tot = ls.reduce((s, l) => s + l.size * .8, 0) + (ls.length - 1) * 5, det = wrap(detail, 150, "600 13px Archivo", 2);
      let y = -tot / 2 - (det[0] ? 9 : 0); word.innerHTML = ls.map((l) => { y += l.size * .8; const r = `<text class="h-w" text-anchor="middle" y="${f1(y)}" fill="${ink}" data-w="${l.w}" style="font-size:${f1(l.size)}px"></text>`; y += 5; return r; }).join("");
      word.querySelectorAll(".h-w").forEach((t, i) => (t.textContent = ws[i])); word.insertAdjacentHTML("beforeend", `<text class="h-s" text-anchor="middle" fill="${ink}">${lines(det, y + (/[gjpqy]/.test(ws[ws.length - 1]) ? 22 : 17), 13)}</text>`); wt = performance.now(); wd.snap(0); wd.to(1);
    };
    const say = () => {
      const it = E.items[E.hl];
      if (E.err) return type("Not found", E.err, cur[1]);
      if (it) { const k = it.folder && it.node.children; return type(it.label, k ? (k.length ? k.slice(0, 2).map((c) => c.label).join(", ") + (k.length > 2 ? ` and ${k.length - 2} more` : "") : "Nothing in it yet") : it.sub, colour(E.hl)[1]); }
      if (E.folder) return type(E.folder.label, E.folder.children.length ? "Click here to go back" : "Nothing in it yet", cur[1]);
      const d = new Date(); type(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, "Point at something", cur[1]);
    };
    const build = () => { const r = chipsR(); chips.innerHTML = E.items.map((it, i) => { const c = colour(i); return `<g class="h-c" style="--c:${c[0]};--i:${c[1]}"><circle class="o" r="${r + 2.5}"/><circle class="b" r="${r}"/>${it.folder ? `<circle class="fd" r="${r - 3}"/>` : ""}${iconG(it.icon, r * .98, 2)}</g>`; }).join(""); sp = E.items.map(() => new Spring(0, 1300, 50)); mark(); };
    const mark = () => [...chips.children].forEach((c, i) => c.classList.toggle("on", i === E.hl));
    return {
      inner: 44, extent: 182, capacity: 12, closeMs: 110, fireMs: 260,
      init() {
        wd = new Spring(1, 900, 46); rs = new Spring(0, 1300, 60); sc = el("g", {}, E.g); const d = el("g", { class: "h-disc" }, sc); d.innerHTML = `<clipPath id="${id}"><circle r="${R}"/></clipPath><circle class="h-back" r="${R + 8}"/>`; base = el("circle", { r: R }, d); const g = el("g", { "clip-path": `url(#${id})` }, d); flood = el("circle", {}, g); word = el("g", {}, d); rim = el("path", { class: "h-rim" }, d); chips = el("g", {}, sc);
      },
      open(t) { t0 = lt = t; closing = fireAt = 0; cur = E.folder ? colOf(E.folder) : paper(); last = cur[0]; base.setAttribute("fill", cur[0]); flood.setAttribute("fill", cur[0]); fl = [0, R]; from = [0, 0]; build(); say(); },
      highlight(i) { mark(); paint(i === null ? (E.folder ? colOf(E.folder) : paper()) : colour(i), i === null ? null : E.ang(i)); rs.snap(0); rs.to(1); say(); },
      level(d, a, o, t) { lt = t; build(); paint(E.folder ? colOf(E.folder) : paper(), d === "in" ? a : null); say(); },
      fire(i, t) { fireAt = t; }, close(t) { closing = t; }, error() { errAt = performance.now(); say(); },
      frame(now, dt) {
        const p = ease.out5(prog(now, t0, 150)), out = closing ? ease.io(prog(now, closing, 100)) : fireAt ? ease.io(prog(now, fireAt, 110, 140)) : 0, l = ease.out5(prog(now, lt, 170)); wd.step(dt); rs.step(dt);
        const bump = fireAt && !RM ? .05 * Math.sin(prog(now, fireAt, 140) * Math.PI) : 0; sc.setAttribute("transform", `scale(${(lerp(.9, 1, p) * (1 - .06 * out) + bump).toFixed(3)})`); sc.setAttribute("opacity", f1((1 - out) * lerp(.5, 1, p)));
        const f = ease.out(prog(now, fl[0], 110)); set(flood, { cx: f1(from[0]), cy: f1(from[1]), r: f1(fl[1] * f) }); if (f >= 1) base.setAttribute("fill", cur[0]);
        word.querySelectorAll(".h-w").forEach((t) => (t.style.fontStretch = lerp(62, +t.dataset.w, clamp(wd.x, 0, 1)).toFixed(1) + "%"));
        const sh = now - errAt < 300 && !RM ? Math.sin((now - errAt) / 22) * 6 * (1 - (now - errAt) / 300) : 0; word.setAttribute("transform", `translate(${f1(sh)} 0)`);
        [...chips.children].forEach((c, i) => { const s = sp[i]; if (!s) return; s.to(i === E.hl ? 1 : 0); s.step(dt); const [x, y] = pol(lerp(R - 6, RO, l) + 5 * s.x, E.ang(i)); c.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) scale(${(1 + .2 * s.x * Math.min(1, 21 / chipsR())).toFixed(3)})`); });
        const it = E.hl !== null, h = it ? lerp(Math.min(.3, TAU / E.items.length / 2) * clamp(rs.x, 0, 1.1), Math.PI, fireAt ? 1 : E.dwell) : 0; rim.setAttribute("d", it && h > .01 ? arc(R + 4, E.ang(E.hl) - h, E.ang(E.hl) + h) : ""); rim.style.stroke = cur[0];
      },
    };
  },
  settings(S, F) {
    const c = S.cur && S.cur.n, col = c ? colOf(c) : PAL[0], heads = [["menu", "Menu", PAL[1]], ["keys", "Shortcut", PAL[2]], ["look", "Look", PAL[4]], ["behave", "Behaviour", PAL[3]]], pg = heads.some((h) => h[0] === S.page) ? S.page : "menu", par = S.cur && S.cur.p, word = (n) => `<button data-pick="${n.id}" class="${n === c ? "on" : ""}" style="--c:${colOf(n)[0]};--i:${colOf(n)[1]}"><span data-label="${n.id}">${esc(n.label)}</span>${isF(n) ? `<sup>${n.children.length}</sup>` : ""}</button>`;
    const fo = c && isF(c) ? c : par;
    const body = {
      menu: () => `<div class="mn"><div class="words" data-scroll><div class="w1">${S.menu.map(word).join("")}</div>${(() => { const ch = []; let q = fo; while (q) { ch.unshift(q); const x = find(q.id); q = x && x.p; } return ch.map((f) => `<div class="w2"><small>In ${esc(f.label)}</small>${f.children.map(word).join("") || "<i>nothing yet</i>"}</div>`).join(""); })()}</div>
        <div class="one" style="--c:${col[0]};--i:${col[1]}">${c ? `<div data-preview=".86" class="pv"></div><label>Name<input data-edit="label" value="${esc(c.label)}"></label><p>${isF(c) ? sub(c) : c.does}</p><div class="mv"><button data-act="up">Earlier</button><button data-act="down">Later</button><button data-act="del">Delete</button></div>` : "<p>Nothing here yet.</p>"}</div></div>`,
      keys: () => `<div class="row"><h3>Open the ring with</h3>${F.keys()}<p>Click the keys to change them. They stop working in other programs while productivity.larp runs.</p></div>`,
      look: () => `<div class="two"><div><div class="row"><h3>Background</h3>${F.seg("theme", [["light", "Paper"], ["dark", "Ink"]])}</div><div class="row"><h3>Size</h3>${F.range("size", 70, 130, 5, "%")}</div></div><div data-preview class="pv"></div></div>`,
      behave: () => `<div class="row"><h3>Choose by</h3>${F.seg("mode", [["hover", "Resting"], ["click", "Clicking"]])}</div>${S.mode === "hover" ? `<div class="row"><h3>Rest for</h3>${F.range("dwell", 150, 800, 10, " ms")}</div>` : ""}<div class="row"><h3>Start with Windows</h3>${F.toggle("startup", "Start with Windows")}</div><div class="row"><h3>Look for updates daily</h3>${F.toggle("updates", "Look for updates daily")}</div>`,
    };
    return `<div class="hl">${heads.map(([k, l, p]) => `<section class="${k === pg ? "open" : ""}" style="--hc:${p[0]};--hi:${p[1]}"><h2><button data-nav="${k}" aria-expanded="${k === pg}">${l}</button>${k === "menu" && k === pg ? `<span><button data-act="add">Add item</button><button data-act="addf">Add folder</button></span>` : ""}${k === pg ? `<span>${F.undo()}</span>` : k === "keys" ? `<em>${S.keys}</em>` : k === "look" ? `<em>${S.theme === "light" ? "Paper" : "Ink"}, ${S.size}%</em>` : k === "behave" ? `<em>${S.mode === "hover" ? `Rest ${S.dwell} ms` : "Click"}</em>` : `<em>${S.menu.length} on the ring</em>`}</h2>${k === pg ? `<div class="bd">${body[k]()}</div>` : ""}</section>`).join("")}</div>`;
  },
};
