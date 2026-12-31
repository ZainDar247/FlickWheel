/* 01 Quiet. One calm Windows 11 surface; a single highlight slides between places. */
const DESIGN = {
  meta: { no: "01", name: "Quiet", theme: "dark", autoR: 100 },
  make(E) {
    const R0 = 58, R1 = 166, M = 5; let disc, hi, bar, ring, old, mid, ha, hw, ho, bw, t0 = 0, lt = -1e9, cd = [0, 0], closing = 0, fireAt = 0, sc;
    const items = () => {
      const n = E.items.length, r = n > 9 ? 118 : 113, room = Math.min(98, TAU * r / n - 8);
      return E.items.map((it, i) => {
        const [x, y] = pol(r, E.ang(i)), rm = Math.abs(Math.sin(E.ang(i))) > .7 ? Math.max(room, 82) : room, txt = room > 44 ? cut(it.label, rm, "12px 'Segoe UI',Inter") : "", ch = it.folder ? pol(R1 - 13, E.ang(i)) : null;
        return `<g class="q-it" data-i="${i}"><g transform="translate(${f1(x)} ${f1(y - (txt ? 9 : 0))})">${iconG(it.icon, 22, 1.5)}</g><text x="${f1(x)}" y="${f1(y + 18)}" text-anchor="middle">${esc(txt)}</text>${ch ? `<path class="q-ch" transform="translate(${f1(ch[0])} ${f1(ch[1])}) rotate(${E.ang(i) * 360 / TAU})" d="M-4 2L0 -2.5L4 2Z"/>` : ""}</g>`;
      }).join("");
    };
    const centre = () => {
      const it = E.items[E.hl];
      if (E.err) mid.innerHTML = `<text class="q-t q-er" text-anchor="middle">${lines(["Didn’t open"], -4, 14)}</text><text class="q-s" text-anchor="middle">${lines(wrap(E.err, 92, "11px 'Segoe UI',Inter", 2), 13, 11)}</text>`;
      else if (it) { const ls = wrap(it.label, 92, "600 14px 'Segoe UI',Inter", 2), y = ls.length > 1 ? -9 : -1; mid.innerHTML = `<text class="q-t" text-anchor="middle">${lines(ls, y, 14)}</text><text class="q-s" text-anchor="middle">${lines(wrap(it.sub, 88, "11px 'Segoe UI',Inter", 2), y + ls.length * 17, 11)}</text>`; }
      else if (E.folder) mid.innerHTML = `<g transform="translate(0 -14)" class="q-x">${iconG("ArrowLeft", 18, 1.5)}</g><text class="q-t" text-anchor="middle">${lines([cut(E.folder.label, 92, "600 14px Inter")], 13, 14)}</text>${E.folder.children.length ? "" : `<text class="q-s" text-anchor="middle" y="29">Nothing here yet</text>`}`;
      else mid.innerHTML = `<g class="q-x">${iconG("X", 18, 1.5)}</g>`;
    };
    const mark = () => ring.querySelectorAll(".q-it").forEach((x, i) => x.classList.toggle("on", i === E.hl));
    const rebuild = () => { ring.innerHTML = items(); mark(); centre(); };
    return {
      inner: R0, extent: R1 + 4, capacity: 12, closeMs: 90, fireMs: 170,
      init() {
        ha = new Spring(0, 1500, 66); hw = new Spring(.4, 1500, 66); ho = new Spring(0, 1800, 85); bw = new Spring(0, 900, 48); sc = el("g", {}, E.g);
        disc = el("g", { class: "q-disc" }, sc); disc.innerHTML = `<path class="q-face" fill-rule="evenodd" d="M${R1} 0A${R1} ${R1} 0 1 1 ${-R1} 0A${R1} ${R1} 0 1 1 ${R1} 0Z"/><circle class="q-in" r="${R0 - 1}"/>`;
        hi = el("path", { class: "q-hi" }, sc); bar = el("path", { class: "q-bar" }, sc); old = el("g", { class: "q-ring" }, sc); ring = el("g", { class: "q-ring" }, sc); mid = el("g", {}, sc);
      },
      open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; ho.snap(0); hw.snap(TAU / E.items.length); old.innerHTML = ""; rebuild(); },
      highlight(i, prev) {
        if (i !== null) { const a = E.ang(i); if (prev === null && ho.x < .15) { ha.snap(a); bw.snap(.3); } else { ha.to(near(a, ha.t)); } ho.to(1); bw.to(1); } else ho.to(0);
        bar.classList.remove("er");
        mark(); centre();
      },
      level(dir, a, o, t) { old.innerHTML = ring.innerHTML; cd = pol(dir === "out" ? 26 : -26, a); lt = t; ho.snap(0); hw.snap(TAU / E.items.length); rebuild(); },
      error() { ho.to(1); centre(); bar.classList.add("er"); setTimeout(() => bar.classList.remove("er"), 1200); },
      fire(i, t) { fireAt = t; }, close(t) { closing = t; },
      frame(now, dt) {
        [ha, hw, ho, bw].forEach((s) => s.step(dt));
        const p = ease.out5(prog(now, t0, 150)), out = closing ? prog(now, closing, 83) : fireAt ? prog(now, fireAt, 90, 80) : 0;
        sc.setAttribute("transform", `scale(${lerp(.94, 1, p) - out * .02})`); sc.setAttribute("opacity", (lerp(.4, 1, p) * (1 - out)).toFixed(3));
        const l = ease.out5(prog(now, lt, 190)), lo = 1 - prog(now, lt, 70);
        ring.setAttribute("transform", `translate(${f1(-cd[0] * (1 - l))} ${f1(-cd[1] * (1 - l))})`); ring.setAttribute("opacity", f1(l)); old.setAttribute("transform", `translate(${f1(cd[0] * (1 - lo))} ${f1(cd[1] * (1 - lo))})`); old.setAttribute("opacity", f1(lo * .8));
        const w = hw.x / 2, a = ha.x; const press = fireAt && !RM ? Math.sin(prog(now, fireAt, 90) * Math.PI) * 3 : 0;
        hi.setAttribute("d", sector(R0 + M + press, R1 - M - press, a - w, a + w, 7, M * 2)); hi.setAttribute("opacity", f1(ho.x));
        // the accent pill at the inner edge stretches along the slice while you rest
        const full = Math.max(.05, w - 9 / R0), rest = E.dwell, hw0 = Math.min(full, 9 / R0), hh = lerp(hw0, full, fireAt ? 1 : ease.io(rest)) * clamp(bw.x, .2, 1.2);
        bar.setAttribute("d", arc(R0 + M + 3, a - hh, a + hh)); bar.setAttribute("opacity", f1(ho.x));
      },
    };
  },
  settings(S, F) {
    const cur = S.cur && S.cur.n, nav = [["menu", "Menu", "LayoutGrid"], ["keys", "Shortcut", "Keyboard"], ["look", "Appearance", "Palette"], ["behave", "Behaviour", "MousePointer2"]];
    const card = (ic, t, d, c) => `<div class="card">${icon(ic, 20, 1.5)}<div><b>${t}</b><small>${d}</small></div><div class="ctl">${c}</div></div>`;
    const pages = {
      menu: () => `<div class="q-menu"><section class="list" data-scroll>${nodes().map(({ n, d }) => `<button class="r ${n === cur ? "on" : ""}" data-pick="${n.id}" style="padding-left:${12 + d * 22}px">${icon(n.icon, 18, 1.5)}<span data-label="${n.id}">${esc(n.label)}</span><small>${isF(n) ? n.children.length : ""}</small></button>`).join("")}</section>
        <section class="edit">${cur ? `<div data-preview=".82" class="pv"></div><label class="f"><span>Name</span><input data-edit="label" value="${esc(cur.label)}"></label><div class="f"><span>${isF(cur) ? "Opens" : "What it does"}</span><p>${isF(cur) ? `A folder with ${cur.children.length} item${cur.children.length === 1 ? "" : "s"}` : cur.does}</p></div>
        <div class="acts"><button data-act="up">${icon("ArrowUp", 16)}Earlier</button><button data-act="down">${icon("ArrowDown", 16)}Later</button><button data-act="del">${icon("Trash2", 16)}Delete</button></div>` : `<p>Nothing selected. Add your first item.</p>`}</section></div>`,
      keys: () => card("Keyboard", "Open the ring", "Works in every program while productivity.larp runs", F.keys()) + card("Mouse", "Mouse button", "Also open the ring with the middle button", F.toggle("mouse", "Mouse button")),
      look: () => card("Sun", "Colour mode", "Used by the ring and by this window", F.seg("theme", [["light", "Light"], ["dark", "Dark"]])) + card("Maximize", "Ring size", "Text grows with it", F.range("size", 70, 130, 5, "%")) + `<div data-preview class="pv big"></div>`,
      behave: () => card("MousePointer2", "Choose by", S.mode === "hover" ? "Rest the pointer on an item, or click it" : "Click an item; resting only highlights it", F.seg("mode", [["hover", "Resting"], ["click", "Clicking"]])) + (S.mode === "hover" ? card("Timer", "Rest time", "Counts only while the pointer is still", F.range("dwell", 150, 800, 10, " ms")) : "") + card("Power", "Start with Windows", "Waits in the tray, ready for your shortcut", F.toggle("startup", "Start with Windows")) + card("RefreshCw", "Check for updates daily", "You choose when to install", F.toggle("updates", "Check for updates")),
    };
    const pg = pages[S.page] ? S.page : "menu", title = nav.find((x) => x[0] === pg)[1];
    return `<div class="q"><nav><h1>productivity.larp</h1>${nav.map(([k, l, i]) => `<button data-nav="${k}" class="${k === pg ? "on" : ""}">${icon(i, 18, 1.5)}${l}</button>`).join("")}</nav><div class="main"><header><h2>${title}</h2><span></span>${pg === "menu" ? `<button class="pri" data-act="add">${icon("Plus", 16)}Add item</button><button data-act="addf">${icon("FolderPlus", 16)}Add folder</button>` : ""}${F.undo()}</header>${pages[pg]()}</div></div>`;
  },
};
