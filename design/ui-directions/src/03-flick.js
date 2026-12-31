/* 03 Flick. No ring and no waiting: draw a short line towards a name; crossing the dotted line chooses it. */
const DESIGN = {
  meta: { no: "03", name: "Flick", theme: "light", autoR: 96, noFolderHover: false,
    autoTail: async (E, mv, wait, idle) => { const a = E.ang(1), p = pol(70, a); await mv(E.cx + E.ox + p[0], E.cy + E.oy + p[1], 300); await wait(350); } },
  /** direction (radians) of an item inside its level; sub-rings keep one place free for the way back */
  slots(n, back) { if (back === null) return { n, idx: -1 }; const m = n + 1; return { n: m, idx: Math.round(((back + TAU) % TAU) / (TAU / m)) % m }; },
  route(node) {
    const chain = []; let c = find(node.id); while (c) { chain.unshift(c); c = c.p && find(c.p.id); }
    let from = null; return chain.map(({ n, l }) => { const s = DESIGN.slots(l.length, from === null ? null : from + Math.PI); let i = l.indexOf(n); if (s.idx >= 0 && i >= s.idx) i++; const a = TAU / s.n * i; from = a; return a; });
  },
  make(E) {
    const LINE = 96, F = "600 14px Hanken"; let trail = [], tags, inkC, ink, lead, line, tr, hub, t0 = 0, lt = 0, closing = 0, fireAt = 0, fi = 0, head = [new Spring(0, 1600, 72), new Spring(0, 1600, 72)], box = [], pop = [], errAt = -1e9;
    const layout = () => {
      const n = E.items.length; box = E.items.map((it, i) => { const a = E.ang(i), s = Math.sin(a), c = Math.cos(a), lb = cut(it.label, 170, F), w = textW(lb, F) + 24 + 26 + (it.folder ? 14 : 0), k = Math.sign(s) * Math.min(1, Math.abs(s) * (n > 8 ? 2.1 : 1.7)); return { a, w, lb, x: s * (LINE + 14) + k * w / 2, y: -c * (LINE + 20 + (Math.abs(s) < .1 ? 4 : 0)) }; });
      pop = box.map(() => new Spring(0, 1500, 56));
      tags.innerHTML = E.items.map((it, i) => { const b = box[i]; return `<g class="f-tag ${it.kind}"><rect x="${f1(-b.w / 2)}" y="-17" width="${f1(b.w)}" height="34" rx="5"/><g transform="translate(${f1(-b.w / 2 + 20)} 0)">${iconG(it.icon, 17, 2)}</g><text x="${f1(-b.w / 2 + 35)}" y="5">${esc(b.lb)}</text>${it.folder ? `<path d="M${f1(b.w / 2 - 15)} -4l4 4l-4 4"/>` : ""}</g>`; }).join("");
    };
    const mark = () => { if (!E.err && tags.querySelector(".er")) layout(); tags.querySelectorAll(".f-tag").forEach((t, i) => t.classList.toggle("on", i === E.hl)); };
    return {
      inner: 16, extent: 236, capacity: 11, closeMs: 90, fireMs: 190, noDwell: true,
      init() { tr = el("g", { class: "f-trail" }, E.g); line = el("g", { class: "f-line" }, E.g); line.innerHTML = `<circle r="${LINE}" class="c"/><circle r="${LINE}" class="d"/>`; lead = el("path", { class: "f-lead" }, E.g); tags = el("g", {}, E.g); inkC = el("path", { class: "f-case" }, E.g); ink = el("path", { class: "f-ink" }, E.g); hub = el("g", { class: "f-hub" }, E.g); hub.innerHTML = `<circle r="7" class="o"/><circle r="4"/>`; },
      arrange() { if (E.path.length && E.items[0].kind !== "back" && !E.embed) { const s = DESIGN.slots(E.items.length, (E.lastA ?? 0) + Math.PI); E.items.splice(s.idx, 0, { kind: "back", label: "Back", icon: "Undo2", sub: "" }); } },
      open(t) { t0 = t; lt = t; closing = fireAt = 0; trail = []; head.forEach((h) => h.snap(0)); layout(); mark(); },
      highlight(i) { mark(); if (i === null) head.forEach((h) => h.to(0)); },
      cross(dx, dy) { if (E.embed || S.mode === "click" || E.hl === null || E.dwellOff || Math.hypot(dx, dy) < LINE) return false; E.choose(E.hl); return true; },
      origin(dir, a, old, fx, fy) {
        if (E.embed || dir === "page") return;
        if (dir === "in") { const keys = E.source === "keys"; if (keys) { const p = pol(LINE * E.scale, a); E.place(E.cx + p[0], E.cy + p[1]); const gx = E.ox, gy = E.oy; E.ox = E.oy = 0; trail.push({ x: E.cx - p[0], y: E.cy - p[1], a, l: E.folder.label }); } else trail.push({ x: fx + E.cx - E.mx, y: fy + E.cy - E.my, a, l: E.folder.label }); if (trail.length > 1) { const pr = trail[trail.length - 1], q = trail[trail.length - 2], sx = pr.x - fx, sy = pr.y - fy; for (const t of trail.slice(0, -1)) { t.x += sx; t.y += sy; } } }
        else { const p = trail.pop(); if (p) for (const t of trail) { t.x += E.cx - p.x; t.y += E.cy - p.y; } }
        E.lastA = trail.length ? trail[trail.length - 1].a : 0; E.px.snap(E.cx); E.py.snap(E.cy); head.forEach((h) => h.snap(0));
      },
      level(d, a, o, t) { lt = t; layout(); mark(); },
      fire(i, t) { fireAt = t; fi = i; }, close(t) { closing = t; }, error(i) { errAt = performance.now(); const t = tags.children[i]; t.classList.add("er"); const b = box[i], w = textW("Didn’t open", F) + 52, why = E.err, q = textW(why, "500 13px Hanken") + 22; t.querySelector("text").textContent = "Didn’t open"; t.querySelector("text").setAttribute("x", f1(-w / 2 + 35)); t.querySelector("g").setAttribute("transform", `translate(${f1(-w / 2 + 20)} 0)`); set(t.querySelector("rect"), { x: f1(-w / 2), width: f1(w) }); b.w = w; t.insertAdjacentHTML("beforeend", `<g class="why" transform="translate(0 ${b.y < 0 ? -32 : 32})"><rect x="${f1(-q / 2)}" y="-12" width="${f1(q)}" height="24" rx="4"/><text text-anchor="middle" y="4.5">${esc(why)}</text></g>`); },
      frame(now, dt) {
        const p = ease.out5(prog(now, lt, 130)), out = closing ? prog(now, closing, 85) : fireAt ? prog(now, fireAt, 80, 110) : 0, fz = fireAt ? prog(now, fireAt, 90) : 0;
        if (E.hl !== null) { if (E.source === "pointer" && !E.embed) { const d = Math.hypot(E.dx, E.dy), k = Math.min(1, (LINE + 6) / Math.max(1, d)); head[0].snap(E.dx * k); head[1].snap(E.dy * k); } else { const q = pol(LINE - 14, E.ang(E.hl)); head[0].to(q[0]); head[1].to(q[1]); } }
        head.forEach((h) => h.step(dt)); const hx = head[0].x, hy = head[1].x, k = 1 - out, st = `M${f1(hx * (fireAt ? 1 : 0) * out)} ${f1(hy * (fireAt ? 1 : 0) * out)}L${f1(hx * (fireAt ? 1 : k))} ${f1(hy * (fireAt ? 1 : k))}`;
        ink.setAttribute("d", st); inkC.setAttribute("d", st); const show = Math.hypot(hx, hy) > 3; ink.style.opacity = inkC.style.opacity = show ? 1 - out : 0;
        const b = box[E.hl]; if (b && show && !fireAt) { const e = [b.x - Math.sign(Math.round(Math.sin(b.a) * 50)) * b.w / 2, b.y]; if (Math.abs(Math.sin(b.a)) < .1) e[1] += b.y < 0 ? 17 : -17; lead.setAttribute("d", `M${f1(hx)} ${f1(hy)}L${f1(e[0])} ${f1(e[1])}`); lead.style.opacity = 1 - out; } else lead.style.opacity = 0;
        const sh = now - errAt < 300 && !RM ? Math.sin((now - errAt) / 22) * 5 * (1 - (now - errAt) / 300) : 0;
        [...tags.children].forEach((t, i) => { const q = box[i], s = pop[i]; if (!q) return; s.to(i === E.hl ? 1 : 0); s.step(dt); const m = lerp(.72, 1, p) - .05 * s.x; const z = 1 + .07 * s.x + (fireAt && i === fi ? .1 * Math.sin(fz * Math.PI) : 0); t.setAttribute("transform", `translate(${f1(q.x * m + (i === E.hl ? sh : 0))} ${f1(q.y * m)}) scale(${z.toFixed(3)})`); t.style.opacity = (fireAt && i !== fi ? 1 - fz : 1 - out) * lerp(.35, 1, p); });
        line.style.opacity = (1 - out) * p * (fireAt ? 1 - fz : 1); hub.style.opacity = 1 - out;
        const c = E.scale, o = [E.px.x, E.py.x], pts = [...trail.map((t) => [(t.x - o[0]) / c, (t.y - o[1]) / c]), [0, 0]]; let h = "";
        if (pts.length > 1) { const d = "M" + pts.map((q) => q.map(f1).join(" ")).join("L"); h = `<path class="cs" d="${d}"/><path class="pt" d="${d}"/>` + trail.map((t, i) => { const [x, y] = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2], w = textW(t.l, "600 12px Hanken") + 16; return `<circle class="dt" cx="${f1(pts[i][0])}" cy="${f1(pts[i][1])}" r="4.5"/><g transform="translate(${f1(x)} ${f1(y)})"><rect x="${f1(-w / 2)}" y="-10" width="${f1(w)}" height="20" rx="4"/><text text-anchor="middle" y="4">${esc(t.l)}</text></g>`; }).join(""); }
        if (tr._h !== h) tr.innerHTML = tr._h = h; tr.style.opacity = 1 - out;
      },
    };
  },
  settings(S, F) {
    const c = S.cur && S.cur.n, chain = []; let q = S.cur; while (q) { chain.unshift(q.n); q = q.p && find(q.p.id); }
    const cols = [S.menu, ...chain.filter(isF).map((n) => n.children)], RH = 42, CW = 232, top = 18; let y0 = top, svg = "", html = "", maxH = 0; const wd = (n) => Math.ceil(textW(n.label, "600 14px Hanken")) + 66;
    cols.forEach((col, d) => {
      let y = top; if (d) { const pi = cols[d - 1].indexOf(chain[d - 1]); const py = y0 + pi * RH; y = Math.max(top, py - (col.length - 1) * RH / 2); const x0 = 24 + (d - 1) * CW + wd(chain[d - 1]), x1 = 24 + d * CW; col.forEach((n, i) => { const on = chain[d] === n, ya = py + 17, yb = y + i * RH + 17; svg += `<path class="${on ? "on" : ""}" d="M${x0} ${ya}C${x0 + 34} ${ya} ${x1 - 44} ${yb} ${x1} ${yb}"/>`; }); if (!col.length) html += `<p style="left:${24 + d * CW}px;top:${py}px">Empty. Add the first item.</p>`; }
      col.forEach((n, i) => { html += `<button data-pick="${n.id}" class="tg ${n === c ? "on" : chain[d] === n ? "way" : ""}" style="left:${24 + d * CW}px;top:${y + i * RH}px">${icon(n.icon, 17, 2)}<span data-label="${n.id}">${esc(n.label)}</span>${isF(n) ? icon("ChevronRight", 15, 2.2) : ""}</button>`; }); y0 = y; maxH = Math.max(maxH, y + col.length * RH);
    });
    const dirs = c ? DESIGN.route(c) : [], names = ["up", "up and right", "right", "down and right", "down", "down and left", "left", "up and left"], pts = [[0, 0]]; dirs.forEach((a) => { const l = pts[pts.length - 1], p = pol(60, a); pts.push([l[0] + p[0], l[1] + p[1]]); });
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    return `<div class="fl"><header><h1>productivity.larp</h1><button data-act="add" class="pri">${icon("Plus", 16, 2.2)}Item</button><button data-act="addf">${icon("Plus", 16, 2.2)}Folder</button>${F.undo()}</header>
      <section class="map" data-scroll><div style="height:${maxH + 10}px;width:${24 + cols.length * CW + 10}px"><svg width="100%" height="100%">${svg}</svg>${html}</div></section>
      <aside>${c ? `<svg class="gl" viewBox="${mx - 150} ${my - 105} 300 210">${pts.slice(0, -1).map((p) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="60"/>`).join("")}<path d="M${pts.map((p) => p.map(f1).join(" ")).join("L")}"/><circle class="s" r="5.5"/><g transform="translate(${pts[pts.length - 1].map(f1).join(" ")}) rotate(${dirs[dirs.length - 1] * 360 / TAU})"><path d="M-9 9L0 0L9 9"/></g></svg>
        <p class="how">Flick ${dirs.map((a) => names[Math.round(a / (TAU / 8)) % 8]).join(", then ")}</p><label>Name<input data-edit="label" value="${esc(c.label)}"></label><p class="does">${isF(c) ? sub(c) : c.does}</p><div class="mv"><button data-act="up">${icon("ArrowUp", 16, 2)}Up</button><button data-act="down">${icon("ArrowDown", 16, 2)}Down</button><button data-act="del">${icon("Trash2", 16, 2)}Delete</button></div>` : "<p>Add your first item.</p>"}</aside>
      <footer><div><b>Shortcut</b>${F.keys()}</div><div><b>Choose by</b>${F.seg("mode", [["hover", "Crossing the line"], ["click", "Clicking"]])}</div><div><b>Length of a flick</b>${F.range("size", 70, 130, 5, "%")}</div><div><b>Paper</b>${F.seg("theme", [["light", "Light"], ["dark", "Dark"]])}</div><div><b>Start with Windows</b>${F.toggle("startup", "Start with Windows")}</div></footer></div>`;
  },
};
