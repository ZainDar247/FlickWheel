
/* ================= Settings rooms: every look has its own way of working; this is only the logic they share ================= */
const KIND = [["open", "App, file or folder", "FolderOpen"], ["url", "Website", "Globe"], ["rdp", "Remote desktop", "Monitor"], ["run", "Command", "SquareTerminal"]];
const ICONSET = ["NotebookPen", "Globe", "Folder", "Music", "Mail", "Image", "Calendar", "HardDrive", "Terminal", "Calculator", "Monitor", "Rocket", "Code", "FileText", "ChartPie", "Camera", "BookOpen", "Timer", "MapPin", "MessageCircle", "Palette", "Gamepad2", "Star", "Heart"];
const FLAGS = [["startup", "Start with Windows", "Starts with Windows"], ["anim", "Animations", "Moves"], ["memory", "Save memory when idle", "Naps when idle"], ["updates", "Look for updates daily", "Looks for updates"]];
const studio = {
  saved: null, slots: [], past: [], fresh: "page", drag: null, E: null,
  fill(n) { if (isF(n)) return n; if (!n.kind) { const d = n.does || ""; n.kind = /browser/.test(d) ? "url" : /command/.test(d) ? "run" : "open"; const s = n.label.toLowerCase().replace(/\s+/g, "-"); n.target = n.kind === "url" ? `https://example.com/${s}` : n.kind === "run" ? `npm run ${s}` : /app/.test(d) ? `C:\\Apps\\${n.label.replace(/\s/g, "")}.exe` : `C:\\Files\\${n.label}`; } return n; },
  data: () => JSON.stringify({ menu: S.menu, size: S.size, dwell: S.dwell, mode: S.mode, keys: S.keys, mouse: S.mouse, hold: S.hold, anim: S.anim, memory: S.memory, updates: S.updates, startup: S.startup, enter: S.enter }),
  snap() { this.past.push(this.data()); if (this.past.length > 60) this.past.shift(); },
  load(json) { Object.assign(S, JSON.parse(json)); if (S.sel && !find(S.sel)) S.sel = null; },
  get dirty() { return this.data() !== this.saved; },
  init() { Object.assign(S, { mouse: "", hold: false, anim: true, memory: false, enter: "pointer", ...S }); nodes().forEach((x) => this.fill(x.n)); this.saved = this.data(); this.slots = [{ t: Date.now() - 864e5 * 2, d: this.saved, l: "Two days ago" }]; S.sel = S.sel || (S.menu[2] || S.menu[0] || {}).id; S.room = Q.get("page") || DESIGN.room.first || ""; },
  chain(id) { const o = []; let c = find(id); while (c) { o.unshift(c.n); c = c.p && find(c.p.id); } return o; },
  /** the folder whose contents are on show: the selected one, or the one the selected item is in */
  get here() { return S.here ? (find(S.here) || {}).n || null : null; },
  level() { const h = this.here; return h ? h.children : S.menu; },
  render() {
    if (!this.saved) this.init();
    const host = document.getElementById("settings"), act = document.activeElement, key = act && host.contains(act) ? [...act.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("") : "";
    const sc = [...host.querySelectorAll("[data-scroll]")].map((x) => [x.dataset.scroll, x.scrollTop, x.scrollLeft]); S.cur = find(S.sel); if (S.cur) this.fill(S.cur.n);
    host.className = "room fresh-" + (RM ? "none" : this.fresh); this.fresh = "none"; host.innerHTML = DESIGN.room.html(S, this.ui);
    for (const [k, t, l] of sc) { const x = host.querySelector(`[data-scroll="${k}"]`); if (x) [x.scrollTop, x.scrollLeft] = [t, l]; }
    const slot = host.querySelector("[data-ring]"); if (slot) { if (!this.E) { this.pv = document.createElement("div"); this.pv.style.cssText = "position:absolute;inset:0;touch-action:none"; slot.append(this.pv); this.E = new Engine(this.pv, { embed: true, onPick: (n) => { if (!isF(n)) { S.sel = n.id; this.fresh = "sel"; this.render(); } } }); } else slot.append(this.pv); const E = this.E, h = this.here; E.fixedScale = +slot.dataset.ring || 0; E.openAt(E.W / 2, E.H / 2); E.source = "keys"; E.path = h ? this.chain(h.id) : []; E.build(); E.D.open(performance.now() - 1e4); const i = E.items.findIndex((x) => x.node && x.node.id === S.sel); if (i >= 0) { E.hl = i; E.D.highlight(i, null); } }
    if (key) { const f = host.querySelector(key); if (f) f.focus({ preventScroll: true }); }
    if (DESIGN.room.after) DESIGN.room.after(host, S);
  },
  /** small helpers for the markup */
  ui: {
    a: (n) => `data-pick="${n.id}" data-drag="${n.id}"`,
    name: (n) => `<span data-label="${n.id}">${esc(n.label)}</span>`,
    edit: (k, v, ph = "") => `<input data-edit="${k}" value="${esc(v ?? "")}" placeholder="${ph}" spellcheck="false" aria-label="${k === "label" ? "Name" : "What it opens"}">`,
    does: (n) => isF(n) ? sub(n) : (KIND.find((k) => k[0] === n.kind) || KIND[0])[1],
    kinds: (n, f) => KIND.map(([k, l, i]) => `<button role="radio" aria-checked="${n.kind === k}" title="${l}" aria-label="${l}" data-kind="${k}">${f ? f(k, l, i) : icon(i, 20, 1.8)}</button>`).join(""),
    icons: (n, f) => ICONSET.map((i) => `<button data-icon="${i}" aria-label="${i}" aria-pressed="${n.icon === i}">${f ? f(i) : icon(i, 20, 1.8)}</button>`).join(""),
    save: (l = ["Undo", "Revert", "Save", "Saved"]) => `<button data-do="undo" ${studio.past.length ? "" : "disabled"}>${l[0]}</button><button data-do="revert" ${studio.dirty ? "" : "disabled"}>${l[1]}</button><button class="save" data-do="save" ${studio.dirty ? "" : "disabled"}>${studio.dirty ? l[2] : l[3]}</button>`,
    keys: () => S.recording ? `<em>press the new keys</em>` : S.keys.split(" + ").map((k) => `<kbd>${k}</kbd>`).join(""),
    more: (l) => `<button data-do="more">${l}</button>${S.more ? `<div class="more" role="dialog">In the app, this opens the looks with their colours and options, your settings file, and help. Those pages aren’t part of this sample.</div>` : ""}`,
  },
  act(d, el) {
    const c = S.cur, L = c && c.l, n = c && c.n;
    switch (d) {
      case "undo": if (this.past.length) this.load(this.past.pop()); return;
      case "revert": this.snap(); this.load(this.saved); return;
      case "save": this.saved = this.data(); this.slots.unshift({ t: Date.now(), d: this.saved, l: "Just now" }); this.slots = this.slots.slice(0, 4); this.fresh = "saved"; return;
      case "rec": S.recording = !S.recording; return;
      case "more": S.more = !S.more; return;
      case "up": { const h = this.here, x = h && find(h.id); S.here = x && x.p ? x.p.id : null; S.sel = h ? h.id : S.sel; this.fresh = "level"; return; }
      case "in": if (n && isF(n)) { S.here = n.id; S.sel = n.children[0] ? n.children[0].id : n.id; this.fresh = "level"; } return;
      case "none": S.sel = null; return;
    }
    this.snap();
    if (d === "add" || d === "folder") { const x = d === "add" ? this.fill(I("New item", "Star", "Opens the app")) : Fo("New folder", "Folder", []), to = el && el.dataset.to ? find(el.dataset.to).n.children : this.level(); if (d === "add") x.target = ""; to.push(x); S.sel = x.id; this.fresh = "sel"; }
    if (!n) return; const i = L.indexOf(n);
    if (d === "del") { L.splice(i, 1); if (S.here === n.id) S.here = c.p ? c.p.id : null; S.sel = (L[i] || L[i - 1] || c.p || {}).id || null; this.fresh = "sel"; }
    if (d === "dup") { const copy = (x) => ({ ...x, id: "n" + uid++, ...(isF(x) ? { children: x.children.map(copy) } : {}) }), x = copy(n); x.label += " 2"; L.splice(i + 1, 0, x); S.sel = x.id; this.fresh = "sel"; }
    if (d === "earlier" && i > 0) L.splice(i - 1, 0, L.splice(i, 1)[0]); if (d === "later" && i < L.length - 1) L.splice(i + 1, 0, L.splice(i, 1)[0]);
    if (d === "out" && c.p) { const up = find(c.p.id); L.splice(i, 1); up.l.splice(up.l.indexOf(c.p) + 1, 0, n); S.here = up.p ? up.p.id : null; }
  },
  move(id, to) {
    const [how, tid] = to.split(":"), a = find(id); if (!a || id === tid || (tid && tid !== "root" && this.chain(tid).some((x) => x.id === id))) return false; this.snap(); a.l.splice(a.l.indexOf(a.n), 1);
    if (how === "into") { (tid === "root" ? S.menu : find(tid).n.children).push(a.n); } else { const b = find(tid); b.l.splice(b.l.indexOf(b.n) + (how === "after" ? 1 : 0), 0, a.n); } S.sel = id; return true;
  },
  value(k, v) { const now = S[k]; v = v === "true" ? true : v === "false" ? false : v; if (now === v) return; if (k !== "theme" && k !== "word") this.snap(); S[k] = v; if (k === "theme") shell.theme(v); },
  bind() {
    const host = document.getElementById("settings"); let skip = false;
    host.addEventListener("click", (e) => {
      if (skip) { skip = false; return; } const t = e.target.closest("[data-pick],[data-room],[data-v],[data-flip],[data-do],[data-kind],[data-icon],[data-slot]"); if (!t || t.closest("[data-ring]")) { if (S.more) { S.more = false; this.render(); } return; } const d = t.dataset, was = S.more; S.more = false;
      if (d.pick) { if (S.sel !== d.pick) this.fresh = "sel"; S.sel = d.pick; if (d.here !== undefined) S.here = d.here || null; } else if (d.room !== undefined) { if (S.room !== d.room) this.fresh = "page"; S.room = d.room; } else if (d.v) { const i = d.v.indexOf(":"); this.value(d.v.slice(0, i), d.v.slice(i + 1)); } else if (d.flip) { this.snap(); S[d.flip] = !S[d.flip]; } else if (d.kind && S.cur) { this.snap(); S.cur.n.kind = d.kind; } else if (d.icon && S.cur) { this.snap(); S.cur.n.icon = d.icon; } else if (d.slot) { this.snap(); this.load(this.slots[+d.slot].d); this.fresh = "page"; } else if (d.do) { if (d.do === "more") S.more = was; this.act(d.do, t); }
      this.render();
    });
    host.addEventListener("focusin", (e) => { if (e.target.dataset.edit) this._b = this.data(); });
    host.addEventListener("input", (e) => {
      const t = e.target, k = t.dataset.edit; if (t.dataset.set) { if (!this._r) { this.snap(); this._r = true; } S[t.dataset.set] = +t.value; if (DESIGN.room.live) DESIGN.room.live(host, t.dataset.set, S); return; }
      if (!k || !S.cur) return; if (this._b) { this.past.push(this._b); this._b = null; } S.cur.n[k] = t.value; if (k === "label") host.querySelectorAll(`[data-label="${S.cur.n.id}"]`).forEach((x) => (x.textContent = t.value || "…")); if (DESIGN.room.typed) DESIGN.room.typed(host, k, S); host.querySelectorAll('[data-do="undo"],[data-do="revert"],[data-do="save"]').forEach((b) => (b.disabled = false)); const sv = host.querySelector(".save"); if (sv && !this._s) { this._s = 1; }
    });
    host.addEventListener("change", (e) => { if (e.target.dataset.set || e.target.dataset.edit) { this._r = false; setTimeout(() => this.render(), e.target.dataset.edit ? 130 : 0); } });
    // dragging: items to another place, and dials and levers to another value
    host.addEventListener("pointerdown", (e) => {
      if (e.button) return; const dial = e.target.closest("[data-dial]"), it = e.target.closest("[data-drag]"), x0 = e.clientX, y0 = e.clientY;
      if (dial) { e.preventDefault(); dial.focus && dial.focus(); const d = dial.dataset, lo = +d.min, hi = +d.max, st = +d.step, v0 = S[d.dial], mode = d.by || "turn"; let did = false;
        const put = (ev) => { const r = (host.querySelector(`[data-dial="${d.dial}"]`) || dial).getBoundingClientRect(); let v; if (mode === "turn") v = lo + (hi - lo) * clamp((near(angOf(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2), d.a0 ? (+d.a0 + +d.a1) / 2 : Math.PI) - (+d.a0 || 0)) / ((+d.a1 || TAU) - (+d.a0 || 0)), 0, 1); else if (mode === "up") v = lo + (hi - lo) * clamp((r.bottom - ev.clientY) / r.height, 0, 1); else if (mode === "along") v = lo + (hi - lo) * clamp((ev.clientX - r.left) / r.width, 0, 1); else v = v0 + Math.round((ev.clientX - x0) / 4) * st; v = clamp(Math.round(v / st) * st, lo, hi); if (v === S[d.dial]) return; if (!did) { this.snap(); did = true; } S[d.dial] = v; this.render(); };
        if (mode !== "scrub") put(e); const up = () => { removeEventListener("pointermove", put); removeEventListener("pointerup", up); if (did) { skip = true; setTimeout(() => (skip = false), 0); } }; addEventListener("pointermove", put); addEventListener("pointerup", up); return; }
      if (!it || e.target.closest("input")) return; const id = it.dataset.drag; let g = null, tgt = null;
      const mv = (ev) => { if (!g) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; g = document.createElement("div"); g.className = "ghost"; const n = find(id).n; g.innerHTML = DESIGN.room.ghost ? DESIGN.room.ghost(n) : `${icon(n.icon, 18, 2)}${esc(n.label)}`; host.append(g); document.body.classList.add("dragging"); }
        g.style.transform = `translate(${ev.clientX + 10}px,${ev.clientY + 6}px)`; g.style.display = "none"; const u = document.elementFromPoint(ev.clientX, ev.clientY), z = u && u.closest("[data-drop]"); g.style.display = ""; host.querySelectorAll(".over,.over-in,.over-after").forEach((x) => x.classList.remove("over", "over-in", "over-after")); tgt = null;
        if (z) { const q = z.dataset.drop, [h, t] = q.split(":"); if (h === "into") { tgt = q; z.classList.add("over-in"); } else { const r = z.getBoundingClientRect(), side = z.dataset.axis === "x" ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height, fo = z.dataset.fo; if (fo && side > .28 && side < .72) { tgt = `into:${t}`; z.classList.add("over-in"); } else { tgt = `${side > .5 ? "after" : "before"}:${t}`; z.classList.add(side > .5 ? "over-after" : "over"); } } } };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (g) { g.remove(); document.body.classList.remove("dragging"); skip = true; setTimeout(() => (skip = false), 0); if (tgt) this.move(id, tgt); this.render(); } }; addEventListener("pointermove", mv); addEventListener("pointerup", up);
    });
    // a dial also works with the arrow keys
    host.addEventListener("keydown", (e) => { const d = e.target.dataset && e.target.dataset.dial && e.target.dataset; if (d && /^Arrow/.test(e.key)) { e.preventDefault(); this.snap(); S[d.dial] = clamp(S[d.dial] + (/Up|Right/.test(e.key) ? 1 : -1) * +d.step, +d.min, +d.max); this.render(); } else if (DESIGN.room.key) DESIGN.room.key(e, host, S); });
    addEventListener("keydown", (e) => { if (shell.view !== "settings") return; if (S.recording) { e.preventDefault(); e.stopPropagation(); if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return; if (e.key !== "Escape") { this.snap(); S.keys = [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt", e.metaKey && "Win", e.code.replace(/^(Key|Digit)/, "")].filter(Boolean).join(" + "); } S.recording = false; this.render(); } else if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); if (this.dirty) { this.act("save"); this.render(); } } }, true);
  },
};
const dialAt = (k, min, max, step, extra = "") => `data-dial="${k}" data-min="${min}" data-max="${max}" data-step="${step}" tabindex="0" role="slider" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${S[k]}" ${extra}`;
