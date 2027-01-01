/* Shared by every prototype: sample menu, geometry, input, state machine, fake desktop, demo bar.
   A direction only supplies the drawing: DESIGN = { meta, make(E), settings(S) }. */
"use strict";
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const pol = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];               // angle in radians, clockwise from 12
const angOf = (x, y) => (Math.atan2(x, -y) + TAU) % TAU;
const near = (a, to) => { let d = (a - to) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return to + d; }; // same angle, closest turn to `to`
const Q = new URLSearchParams(location.search || (/=/.test(window.name) ? window.name : "")); // a page that shows a prototype in a frame can also pass its options as the name of the frame
const f1 = (v) => v.toFixed(2);
const NS = "http://www.w3.org/2000/svg";
const el = (tag, at = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (parent) parent.appendChild(n); return n; };
const set = (n, at) => { for (const k in at) n.setAttribute(k, at[k]); return n; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icon = (name, size = 24, sw = 1.75, extra = "") => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${ICONS[name] || ICONS.Circle}</svg>`;
/** icon centred on 0,0 as an svg <g> */
const iconG = (name, size, sw = 1.75) => `<g transform="scale(${size / 24}) translate(-12 -12)" fill="none" stroke="currentColor" stroke-width="${f1(sw * 24 / size)}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.Circle}</g>`;

const RM0 = matchMedia("(prefers-reduced-motion: reduce)");
let RM = Q.has("rm") || RM0.matches;
/** damped spring; jumps when motion is reduced */
class Spring {
  constructor(x, k = 700, c = 42) { this.x = this.t = x; this.v = 0; this.k = k; this.c = c; }
  to(t) { this.t = t; if (RM) this.snap(t); return this; }
  snap(x) { this.x = this.t = x; this.v = 0; return this; }
  step(dt) { if (RM) return this.snap(this.t); let n = Math.max(1, Math.ceil(dt / .004)); const h = dt / n; while (n--) { this.v += (this.k * (this.t - this.x) - this.c * this.v) * h; this.x += this.v * h; } }
}
/** eased 0..1 clock */
const ease = { out: (t) => 1 - Math.pow(1 - t, 3), out5: (t) => 1 - Math.pow(1 - t, 5), io: (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2) };
const prog = (now, t0, ms, delay = 0) => RM || ms <= 0 ? 1 : clamp((now - t0 - delay) / ms, 0, 1);

/** rounded annular sector */
function sector(r0, r1, a0, a1, cr = 0, gap = 0) {
  if (a1 - a0 >= TAU - .001) a1 = a0 + TAU - .001;
  const g0 = Math.min(gap / 2 / r0, (a1 - a0) * .4), g1 = Math.min(gap / 2 / r1, (a1 - a0) * .4);
  const o0 = a0 + g1, o1 = a1 - g1, i0 = a0 + g0, i1 = a1 - g0;
  const c = Math.min(cr, (r1 - r0) / 2, (o1 - o0) * r1 / 2, (i1 - i0) * r0 / 2);
  const P = (r, a) => pol(r, a).map(f1).join(" "), mix = (r, a, b, r2) => { const t = (r2 - r0) / (r1 - r0 || 1); return P(r2, lerp(a, b, t)); };
  const d1 = c / r1, d0 = c / r0, L = (x) => (x > Math.PI ? 1 : 0);
  return `M${P(r1, o0 + d1)}A${f1(r1)} ${f1(r1)} 0 ${L(o1 - o0 - 2 * d1)} 1 ${P(r1, o1 - d1)}Q${P(r1, o1)} ${mix(0, i1, o1, r1 - c)}L${mix(0, i1, o1, r0 + c)}Q${P(r0, i1)} ${P(r0, i1 - d0)}A${f1(r0)} ${f1(r0)} 0 ${L(i1 - i0 - 2 * d0)} 0 ${P(r0, i0 + d0)}Q${P(r0, i0)} ${mix(0, i0, o0, r0 + c)}L${mix(0, i0, o0, r1 - c)}Q${P(r1, o0)} ${P(r1, o0 + d1)}Z`;
}
const arc = (r, a0, a1) => { a1 = Math.min(a1, a0 + TAU - .001); const [x0, y0] = pol(r, a0), [x1, y1] = pol(r, a1); const [xm, ym] = pol(r, (a0 + a1) / 2); return `M${f1(x0)} ${f1(y0)}A${r} ${r} 0 0 1 ${f1(xm)} ${f1(ym)}A${r} ${r} 0 0 1 ${f1(x1)} ${f1(y1)}`; };

const mctx = document.createElement("canvas").getContext("2d");
const textW = (s, font) => { mctx.font = font; return mctx.measureText(s).width; };
const cut = (s, max, font) => { if (textW(s, font) <= max) return s; while (s.length > 1 && textW(s + "…", font) > max) s = s.slice(0, -1); return s.trim() + "…"; };
/** break a label into at most `n` lines */
function wrap(s, max, font, n = 2) {
  const out = []; let cur = "";
  for (const w of s.split(" ")) { const t = cur ? cur + " " + w : w; if (!cur || textW(t, font) <= max) cur = t; else { out.push(cur); cur = w; } }
  out.push(cur);
  if (out.length > n) out.splice(n - 1, 99, out.slice(n - 1).join(" "));
  return out.map((l) => cut(l, max, font));
}
const lines = (ls, y, size, lh = 1.18) => ls.map((l, i) => `<tspan x="0" y="${f1(y + i * size * lh)}">${esc(l)}</tspan>`).join("");

/* ---------------- sample menu (invented, neutral) ---------------- */
let uid = 0;
const I = (label, icon, does, more = {}) => ({ id: "n" + uid++, label, icon, does, ...more });
const Fo = (label, icon, children) => ({ id: "n" + uid++, label, icon, children });
const ALL = [
  I("Notes", "NotebookPen", "Opens the app"), I("Browser", "Globe", "Opens the app"),
  Fo("Projects", "Folder", [
    Fo("Website", "PanelsTopLeft", [I("Preview", "Eye", "Opens in your browser"), I("Edit code", "Code", "Opens the app"), I("Run server", "Terminal", "Runs a command"), I("Publish", "Rocket", "Runs a command")]),
    I("Garden plan", "Sprout", "Opens the folder"), I("Budget", "ChartPie", "Opens the file"), I("Slides", "Presentation", "Opens the file"), I("Research", "FlaskConical", "Opens the folder")]),
  I("Music", "Music", "Opens the app"),
  I("Mail", "Mail", "Opens in your browser"),
  Fo("Photos", "Image", [I("Holiday", "Palmtree", "Opens the folder"), I("Screenshots", "Scan", "Opens the folder"), I("Wallpapers", "Wallpaper", "Opens the folder"), I("Edit photo", "Crop", "Opens the app")]),
  I("Calendar", "Calendar", "Opens in your browser"),
  Fo("Files", "HardDrive", [I("Downloads", "Download", "Opens the folder"), I("Documents", "FileText", "Opens the folder"), I("Desktop", "Monitor", "Opens the folder"), Fo("Archive", "Archive", []), I("Old drive", "Usb", "Opens the folder", { fails: "The folder is not there any more." })]),
  I("Terminal", "Terminal", "Opens the app"), I("Calculator", "Calculator", "Opens the app"), I("Weather", "CloudSun", "Opens in your browser"), I("Timer", "Timer", "Opens the app"),
  I("Maps", "MapPin", "Opens in your browser"), I("Chat", "MessageCircle", "Opens the app"), I("Recipes", "ChefHat", "Opens in your browser"), I("Books", "BookOpen", "Opens the folder"),
  I("Camera", "Camera", "Opens the app"), I("Games", "Gamepad2", "Opens the app"), I("Paint", "Palette", "Opens the app"), I("Radio", "Radio", "Opens in your browser")];
const isF = (n) => Array.isArray(n.children);
const sub = (n) => isF(n) ? (n.children.length ? `Folder, ${n.children.length} item${n.children.length > 1 ? "s" : ""}` : "Empty folder") : n.does || "";

/* ---------------- app state the Settings mock-up edits ---------------- */
const S = {
  menu: ALL.slice(0, clamp(+Q.get("n") || 8, 1, 20)), size: 100, dwell: 300, mode: Q.get("mode") || "hover", theme: Q.get("theme") || "", startup: true, updates: true,
  keys: "Ctrl + Shift + Z", sel: null, page: Q.get("page") || "menu", bg: Q.get("bg") || "wall", sound: false,
};

/* ---------------- the ring engine ---------------- */
class Engine {
  constructor(root, { embed = false, onPick } = {}) {
    this.root = root; this.embed = embed; this.onPick = onPick; this.isOpen = false; this.hl = null; this.items = []; this.path = []; this.page = 0; this.rest = 0; this.speed = 0; this.source = "pointer";
    this.svg = el("svg", { class: "ring-svg", width: "100%", height: "100%", role: "menu", "aria-label": "Ring" }, root);
    this.g = el("g", {}, this.svg);
    this.px = new Spring(0, 900, 60); this.py = new Spring(0, 900, 60);
    this.D = Object.assign({ inner: 40, extent: 200, capacity: 12, closeMs: 120, fireMs: 200, init() { }, open() { }, highlight() { }, level() { }, fire() { }, error() { }, close() { }, frame() { } }, DESIGN.make(this));
    this.D.init();
    this.live = document.createElement("div"); this.live.className = "sr"; this.live.setAttribute("aria-live", "polite"); root.appendChild(this.live);
    const pt = (e) => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    root.addEventListener("pointermove", (e) => { if (e.isTrusted !== false) this.user = performance.now(); this.move(...pt(e)); });
    root.addEventListener("pointerdown", (e) => { this.user = performance.now(); const p = pt(e); if (e.button === 0) this.press(...p); });
    root.addEventListener("pointerleave", () => { if (embed) this.setHl(null); });
    root.addEventListener("contextmenu", (e) => { e.preventDefault(); if (this.isOpen && !this.closing) this.path.length ? this.back() : embed || this.close(); else if (!embed) this.openAt(...pt(e)); });
    root.addEventListener("wheel", (e) => { if (this.pages > 1) { e.preventDefault(); this.turn(e.deltaY > 0 ? 1 : -1); } }, { passive: false });
    let last = performance.now();
    const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(.034, (now - last) / 1000); last = now; if (!root.isConnected || !root.offsetWidth) return; this.tick(now, dt); };
    requestAnimationFrame(loop);
  }
  get W() { return this.root.clientWidth; } get H() { return this.root.clientHeight; }
  get scale() { const s = (this.fixedScale || 1) * S.size / 100; return this.embed ? Math.min(s, (Math.min(this.W, this.H) / 2 - 8) / this.D.extent) : s; }
  level_() { let l = S.menu; for (const n of this.path) l = n.children; return l; }
  get folder() { return this.path[this.path.length - 1] || null; }
  build() {
    const cap = this.D.capacity, lv = this.level_(), item = (n) => ({ kind: "node", node: n, label: n.label, icon: n.icon, folder: isF(n), sub: sub(n) });
    if (!lv.length) { this.pages = 1; this.items = [{ kind: "back", label: "Back", icon: "Undo2", sub: "" }, { kind: "add", label: "Add items", icon: "Plus", sub: "Opens Settings" }]; }
    else if (lv.length <= cap) { this.pages = 1; this.page = 0; this.items = lv.map(item); }
    else {
      const size = cap - 1; this.pages = Math.ceil(lv.length / size); this.page = ((this.page % this.pages) + this.pages) % this.pages;
      this.items = [...lv.slice(this.page * size, (this.page + 1) * size).map(item), { kind: "more", label: "More", icon: "Ellipsis", sub: `Page ${this.page + 1} of ${this.pages}` }];
    }
    if (this.D.arrange) this.D.arrange();
  }
  ang(i, n = this.items.length) { return TAU / n * i; }
  place(x, y, snap) {
    const m = this.D.extent * this.scale + 10, W = this.W, H = this.H, k = this.embed;
    const cx = k ? W / 2 : W <= 2 * m ? W / 2 : clamp(x, m, W - m), cy = k ? H / 2 : H <= 2 * m ? H / 2 : clamp(y, m, H - m);
    // the real app warps the pointer to the centre; a browser can't, so the prototype measures from where the pointer is
    this.ox = k ? 0 : x - cx; this.oy = k ? 0 : y - cy; this.cx = cx; this.cy = cy;
    if (snap) { this.px.snap(cx); this.py.snap(cy); } else { this.px.to(cx); this.py.to(cy); }
  }
  openAt(x, y) {
    clearTimeout(this.ct); this.closing = false; this.isOpen = true; this.path = []; this.page = 0; this.hl = null; this.rest = 0; this.mx = x; this.my = y; this.source = "pointer"; this.wasOut = false; this.dwellOff = false; this.err = null;
    this.place(x, y, true); this.build(); this.t0 = performance.now(); this.root.classList.add("open"); this.g.style.display = ""; this.apply(); this.D.open(this.t0); this.D.frame(this.t0, 0); this.say();
  }
  apply() { this.g.setAttribute("transform", `translate(${f1(this.px.x)} ${f1(this.py.x)}) scale(${this.scale})`); }
  rel(x, y) { return [(x - this.ox - this.cx) / this.scale, (y - this.oy - this.cy) / this.scale]; }
  hit(dx, dy) { if (this.D.hit) return this.D.hit(dx, dy); if (Math.hypot(dx, dy) < this.D.inner) return null; const n = this.items.length; return n ? Math.floor(((angOf(dx, dy) + TAU / n / 2) % TAU) / (TAU / n)) % n : null; }
  move(x, y) {
    const now = performance.now(), d = Math.hypot(x - this.mx, y - this.my), dt = Math.max(1, now - (this.mt || 0)); this.mt = now;
    this.speed = lerp(this.speed, d / dt, .5); this.mx = x; this.my = y;
    if (!this.isOpen || this.closing) return;
    if (d > 0) this.source = "pointer";
    const [dx, dy] = this.rel(x, y); this.dx = dx; this.dy = dy;
    const h = this.hit(dx, dy);
    if (h !== null || Math.hypot(dx, dy) > this.D.inner) this.wasOut = true;
    this.setHl(h);
    if (this.D.cross && this.D.cross(dx, dy)) return;
  }
  setHl(i) {
    if (i === this.hl) return; const prev = this.hl; this.hl = i; this.rest = 0; this.dwellOff = false; if (i !== null) this.err = null;
    this.D.highlight(i, prev); this.say(); if (i !== null && this.D.tick) this.D.tick();
  }
  say() { const it = this.items[this.hl]; this.live.textContent = it ? `${it.label}. ${it.sub}` : this.folder ? this.folder.label : ""; }
  press(x, y) {
    if (!this.isOpen || this.closing) { if (!this.embed) this.openAt(x, y); return; }
    this.move(x, y); const [dx, dy] = this.rel(x, y), h = this.hit(dx, dy);
    if (h === null) return this.path.length ? this.back() : this.embed ? 0 : this.close();
    this.choose(h);
  }
  choose(i) {
    const it = this.items[i]; if (!it || this.closing) return; const a = this.ang(i); this.rest = 0;
    if (it.kind === "back") return this.back();
    if (it.kind === "more") return this.turn(1, a);
    if (it.kind === "add") { this.finish(i, "Settings"); return; }
    if (it.folder) { if (this.onPick) this.onPick(it.node); if (this.D.enter && this.D.enter(i)) return; return this.go("in", a, () => this.path.push(it.node)); }
    if (this.onPick) return this.onPick(it.node);
    if (it.node.fails) { this.err = it.node.fails; this.dwellOff = true; this.D.error(i, it.node.fails); this.live.textContent = `${it.label} didn't open. ${it.node.fails}`; toast(`${it.label} didn’t open`); return; }
    this.finish(i, it.label);
  }
  finish(i, label) {
    toast(`${label} opened, ${((performance.now() - this.t0) / 1000).toFixed(1)} s after the shortcut`);
    if (this.embed) return; this.D.fire(i, performance.now()); this.end(this.D.fireMs);
  }
  back() { if (this.D.goBack && this.D.goBack()) return; if (this.path.length) this.go("out", this.lastA || 0, () => this.path.pop()); }
  turn(d, a = d > 0 ? Math.PI / 2 : -Math.PI / 2) { if (this.pages > 1) this.go("page", a, () => { this.page += d; }, true); }
  go(dir, a, change, keepPage) {
    const old = { items: this.items, path: this.path.slice(), hl: this.hl }; if (dir === "in") this.lastA = a;
    change(); if (!keepPage) this.page = 0; this.hl = null; this.rest = 0; this.wasOut = false; this.err = null;
    const ptr = this.source === "pointer"; const fx = this.px.x, fy = this.py.x;
    if (ptr) this.place(this.mx, this.my);
    if (this.D.origin) this.D.origin(dir, a, old, fx, fy);
    this.build(); this.lt = performance.now(); this.D.level(dir, a, old, this.lt);
    if (!ptr) { this.hl = 0; this.D.highlight(0, null); }
    this.say();
  }
  close() { if (!this.isOpen || this.closing) return; this.D.close(performance.now()); this.end(this.D.closeMs); }
  end(ms) { this.closing = true; clearTimeout(this.ct); const done = () => { this.isOpen = false; this.closing = false; this.hl = null; this.g.style.display = "none"; this.root.classList.remove("open"); }; RM ? done() : (this.ct = setTimeout(done, ms)); }
  dwellFor(it) { return it.folder || it.kind !== "node" ? Math.min(180, S.dwell) : S.dwell; }
  /** 0..1 while the pointer rests on a slice */
  get dwell() { const it = this.items[this.hl]; return it && !this.dwellOff ? clamp(this.rest / Math.max(1, this.dwellFor(it)), 0, 1) : 0; }
  key(e) {
    if (e.target.closest && e.target.closest("input,select,textarea")) return;
    if (!this.isOpen) { if (e.key === " " || e.key === "Enter") { if (e.target.closest && e.target.closest("button,a")) return; e.preventDefault(); this.openAt(this.mx ?? this.W / 2, this.my ?? this.H / 2); } return; }
    if (this.closing) return; this.user = performance.now();
    const n = this.items.length, mv = (d) => { e.preventDefault(); this.source = "keys"; if (this.D.step && this.D.step(e.key, d)) return; this.setHl(this.hl === null ? (d > 0 ? 0 : n - 1) : (this.hl + d + n) % n); };
    switch (e.key) {
      case "Escape": e.preventDefault(); return this.close();
      case "ArrowRight": case "ArrowDown": return mv(1);
      case "ArrowLeft": case "ArrowUp": return mv(-1);
      case "Tab": return mv(e.shiftKey ? -1 : 1);
      case "Backspace": e.preventDefault(); return this.back();
      case "PageDown": return this.turn(1); case "PageUp": return this.turn(-1);
      case "Enter": case " ": e.preventDefault(); this.source = "keys"; if (this.hl !== null) this.choose(this.hl); return;
    }
    if (/^[1-9]$/.test(e.key) && +e.key <= n) { this.source = "keys"; this.setHl(+e.key - 1); return this.choose(+e.key - 1); }
    if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey) { const o = this.hl ?? -1; for (let k = 1; k <= n; k++) { const j = (o + k) % n; if (this.items[j].label.toLowerCase().startsWith(e.key.toLowerCase())) { this.source = "keys"; return this.setHl(j); } } }
  }
  tick(now, dt) {
    if (!this.isOpen) return;
    if (now - (this.mt || 0) > 30) this.speed *= .6;
    const it = this.items[this.hl];
    // "resting" means resting: time only counts while the pointer is slow, and a fast pass resets it
    if (it && S.mode === "hover" && this.source === "pointer" && !this.closing && !this.dwellOff && !this.D.noDwell && !this.embed) {
      if (this.speed > .55) this.rest = 0; else this.rest += dt * 1000;
      if (this.rest >= this.dwellFor(it)) this.choose(this.hl);
    } else if (!it && this.wasOut && this.path.length && S.mode === "hover" && this.source === "pointer" && !this.closing && !this.embed && !this.D.noDwell) {
      this.rest += dt * 1000; if (this.rest > 450) this.back(); // resting on the centre goes back
    } else if (!it) this.rest = 0;
    this.px.step(dt); this.py.step(dt); this.apply(); this.D.frame(now, dt);
  }
}

/* ---------------- fake desktop ---------------- */
function desktop(kind) {
  if (kind === "doc") return `<rect width="1600" height="1000" fill="#fff"/>` + Array.from({ length: 30 }, (_, i) => i % 7 === 0 ? `<rect x="120" y="${60 + i * 32}" width="${380 + (i * 97) % 300}" height="16" fill="#1c1c1c"/>` : `<rect x="120" y="${60 + i * 32}" width="${1080 + (i * 173) % 280}" height="9" fill="#8a8f98"/>`).join("");
  if (kind === "busy") { const c = ["#e5484d", "#30a46c", "#0091ff", "#f5a623", "#fff", "#8e4ec6", "#12a594"]; return `<rect width="1600" height="1000" fill="#16181d"/>` + Array.from({ length: 420 }, (_, i) => `<rect x="${(i % 14) * 116 + (i * 37) % 22}" y="${Math.floor(i / 14) * 34 + 8}" width="${30 + (i * 53) % 76}" height="${10 + (i * 7) % 14}" fill="${c[(i * 5 + (i >> 3)) % 7]}"/>`).join(""); }
  return `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb3c4"/><stop offset=".6" stop-color="#e9d9bf"/><stop offset="1" stop-color="#e3b98d"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#sk)"/><circle cx="1130" cy="430" r="62" fill="#fff3da"/>
  <path d="M0 610Q240 480 520 560T1010 520T1600 600V1000H0Z" fill="#a9b6a5"/><path d="M0 700Q300 580 640 680T1240 640T1600 690V1000H0Z" fill="#74897c"/><path d="M0 800Q380 690 760 790T1600 770V1000H0Z" fill="#48635b"/><path d="M0 900Q420 820 900 890T1600 870V1000H0Z" fill="#2b4442"/>
  <g transform="translate(980 110)"><rect width="430" height="290" rx="8" fill="#fbfbfa"/><rect width="430" height="34" rx="8" fill="#e9e9e6"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="24" y="${62 + i * 34}" width="${330 - (i * 61) % 150}" height="9" fill="#b9bcbc"/>`).join("")}</g>
  <g transform="translate(110 150)"><rect width="380" height="240" rx="8" fill="#22262b"/><rect width="380" height="34" rx="8" fill="#30353b"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="24" y="${60 + i * 32}" width="${250 - (i * 83) % 160}" height="9" fill="${["#7fb58f", "#c8a56a", "#7d9dbb"][i % 3]}"/>`).join("")}</g>`;
}
const BGS = [["wall", "Wallpaper"], ["doc", "White page"], ["busy", "Busy screen"]];
let toastT;
function toast(msg) { const t = document.getElementById("toast"); if (!t) return; t.textContent = msg; t.className = "on"; clearTimeout(toastT); toastT = setTimeout(() => (t.className = ""), 2600); }

/* ---------------- Settings mock-up runtime: everything on the page really edits S ---------------- */
const past = [];
const nodes = (l = S.menu, d = 0, p = null) => l.flatMap((n) => [{ n, d, p, l }, ...(isF(n) ? nodes(n.children, d + 1, n) : [])]);
const find = (id) => nodes().find((x) => x.n.id === id);
const snap = () => { past.push(JSON.stringify({ menu: S.menu, size: S.size, dwell: S.dwell, mode: S.mode, keys: S.keys })); if (past.length > 50) past.shift(); document.querySelectorAll("[data-act=undo]").forEach((b) => (b.disabled = false)); };
const FIELD = {
  range: (k, min, max, step, unit) => `<span class="rng"><input type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${S[k]}" aria-label="${k === "size" ? "Ring size" : "Rest time"}" style="--p:${(S[k] - min) / (max - min) * 100}%"><output data-out="${k}" data-unit="${unit}">${S[k]}${unit}</output></span>`,
  seg: (k, opts) => `<span class="seg" role="radiogroup">${opts.map(([v, l]) => `<button role="radio" aria-checked="${S[k] === v}" data-val="${k}:${v}">${l}</button>`).join("")}</span>`,
  toggle: (k, label) => `<button class="tog" role="switch" aria-checked="${S[k]}" aria-label="${label}" data-tog="${k}"><i></i></button>`,
  keys: () => `<button class="keys" data-act="record" aria-label="Change shortcut">${S.recording ? `<em>Press the new keys, or Esc</em>` : S.keys.split(" + ").map((k) => `<kbd>${k}</kbd>`).join("")}</button>`,
  undo: () => `<button class="undo" data-act="undo" ${past.length ? "" : "disabled"}>${icon("Undo2", 15)}Undo</button>`,
};
let setEngine;
function renderSettings() {
  if (DESIGN.room) return studio.render();
  const host = document.getElementById("settings"); const sel = find(S.sel) || nodes()[2] || nodes()[0]; S.sel = sel ? sel.n.id : null; S.cur = sel;
  const sc = [...host.querySelectorAll("[data-scroll]")].map((x) => [x.scrollTop, x.scrollLeft]);
  host.innerHTML = DESIGN.settings(S, FIELD);
  host.querySelectorAll("[data-scroll]").forEach((x, i) => { if (sc[i]) [x.scrollTop, x.scrollLeft] = sc[i]; });
  const pv = host.querySelector("[data-preview]");
  if (pv) {
    setEngine = new Engine(pv, { embed: true, onPick: (n) => { S.sel = n.id; if (!isF(n)) renderSettings(); } });
    if (pv.dataset.preview) setEngine.fixedScale = +pv.dataset.preview; else setEngine.fixedScale = 0;
    setEngine.openAt(pv.clientWidth / 2, pv.clientHeight / 2); setEngine.source = "keys";
    if (sel) { const p = []; let c = sel; while (c && c.p) { p.unshift(c.p); c = find(c.p.id); } if (p.length && !DESIGN.meta.flatPreview) { setEngine.path = p; setEngine.build(); setEngine.D.open(performance.now() - 1e4); } const i = setEngine.items.findIndex((x) => x.node === sel.n); if (i >= 0) { setEngine.hl = i; setEngine.D.highlight(i, null); } }
  }
  if (DESIGN.afterSettings) DESIGN.afterSettings(host);
}
function bindSettings() {
  if (DESIGN.room) return studio.bind();
  const host = document.getElementById("settings");
  host.addEventListener("click", (e) => {
    const t = e.target.closest("[data-pick],[data-nav],[data-val],[data-tog],[data-act]"); if (!t || t.closest("[data-preview]")) return;
    const d = t.dataset;
    if (d.pick) { S.sel = d.pick; if (d.nav) S.page = d.nav; return renderSettings(); }
    if (d.nav) { S.page = d.nav; return renderSettings(); }
    if (d.val) { snap(); const [k, v] = d.val.split(":"); S[k] = v; if (k === "theme") return shell.theme(v); return renderSettings(); }
    if (d.tog) { snap(); S[d.tog] = !S[d.tog]; t.setAttribute("aria-checked", S[d.tog]); return; }
    const cur = S.cur;
    if (d.act === "undo" && past.length) { Object.assign(S, JSON.parse(past.pop())); return renderSettings(); }
    if (d.act === "record") { S.recording = true; return renderSettings(); }
    if (d.act === "back" && setEngine) return setEngine.back();
    snap();
    if (d.act === "add" || d.act === "addf") { const n = d.act === "add" ? I("New item", "Circle", "Not finished yet") : Fo("New folder", "Folder", []); const into = d.into ? find(d.into).n.children : cur && isF(cur.n) ? cur.n.children : cur ? cur.l : S.menu; into.push(n); S.sel = n.id; }
    if (d.act === "del" && cur) { const i = cur.l.indexOf(cur.n); cur.l.splice(i, 1); S.sel = (cur.l[i] || cur.l[i - 1] || cur.p || S.menu[0] || {}).id; }
    if ((d.act === "up" || d.act === "down") && cur) { const i = cur.l.indexOf(cur.n), j = i + (d.act === "up" ? -1 : 1); if (j >= 0 && j < cur.l.length) cur.l.splice(j, 0, cur.l.splice(i, 1)[0]); }
    renderSettings();
  });
  host.addEventListener("focusin", (e) => { if (e.target.dataset.edit) snap(); });
  host.addEventListener("input", (e) => {
    const t = e.target, k = t.dataset.set;
    if (k) { S[k] = +t.value; t.style.setProperty("--p", (t.value - t.min) / (t.max - t.min) * 100 + "%"); host.querySelectorAll(`[data-out="${k}"]`).forEach((o) => (o.textContent = t.value + (o.dataset.unit || ""))); if (DESIGN.onRange) DESIGN.onRange(host, k); }
    if (t.dataset.edit === "label" && S.cur) { S.cur.n.label = t.value || "Untitled"; host.querySelectorAll(`[data-label="${S.cur.n.id}"]`).forEach((x) => (x.textContent = S.cur.n.label)); if (setEngine) { setEngine.build(); setEngine.D.open(performance.now() - 1e4); if (setEngine.hl !== null) setEngine.D.highlight(setEngine.hl, null); } }
  });
  addEventListener("keydown", (e) => {
    if (!S.recording) return; e.preventDefault(); e.stopPropagation();
    if (e.key === "Escape") S.recording = false; else if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return; else { snap(); S.keys = [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt", e.metaKey && "Win", e.code.replace(/^(Key|Digit)/, "")].filter(Boolean).join(" + "); S.recording = false; }
    renderSettings();
  }, true);
}

/* ---------------- demo shell (not part of any design) ---------------- */
const shell = {
  theme(v) { S.theme = v; document.documentElement.dataset.theme = v; shell.sync(); if (shell.view === "settings") renderSettings(); if (shell.E) { shell.E.D.retheme?.(); if (shell.E.isOpen) { shell.E.D.open(performance.now() - 1e4); } } },
  show(v) { shell.view = v; document.body.dataset.view = v; if (v === "settings") renderSettings(); else shell.E.root.focus(); shell.sync(); },
  sync() { document.querySelectorAll("#bar [data-k]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === "view" ? shell.view === b.dataset.v : b.dataset.k === "rm" ? RM : String(S[b.dataset.k]) === b.dataset.v || (b.dataset.k === "sound" && S.sound)))); },
  bg(v) { S.bg = v; document.getElementById("desk").innerHTML = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">${desktop(v)}</svg>`; shell.sync(); },
  start() {
    const M = DESIGN.meta; if (!S.theme) S.theme = M.theme || "dark"; document.documentElement.dataset.theme = S.theme;
    const b = (k, v, l, t = "") => `<button data-k="${k}" data-v="${v}" title="${t}">${l}</button>`;
    document.body.innerHTML = `<div id="stage" tabindex="-1"><div id="desk"></div></div><main id="settings"></main><div id="hint"><b>${M.name}</b><span>Click anywhere to open the ring at the pointer</span></div><div id="toast" role="status"></div>
      <div id="bar"><a href="index.html" title="All directions">All looks</a><strong>${M.no} ${M.name}</strong><span class="grp">${b("view", "overlay", "Ring")}${b("view", "settings", "Settings")}</span><span class="grp ring-only">${b("mode", "hover", "Hover", "Rest on a slice to choose; clicking also works")}${b("mode", "click", "Click", "Only a click chooses")}</span><span class="grp">${b("theme", "light", "Light")}${b("theme", "dark", "Dark")}</span>
      <label class="ring-only">Slices <select id="cnt">${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 20].map((n) => `<option ${n === S.menu.length ? "selected" : ""}>${n}</option>`).join("")}</select></label><label class="ring-only">Behind <select id="bgs">${BGS.map(([v, l]) => `<option value="${v}" ${v === S.bg ? "selected" : ""}>${l}</option>`).join("")}</select></label><span class="grp">${M.sound ? b("sound", "true", "Sound") : ""}${b("rm", "1", "Less motion")}</span></div>`;
    const stage = document.getElementById("stage"), E = (shell.E = new Engine(stage)); E.mx = innerWidth / 2; E.my = innerHeight / 2;
    if (Q.has("embed")) document.body.classList.add("embed");
    shell.bg(S.bg); bindSettings(); shell.show(Q.get("view") === "settings" ? "settings" : "overlay");
    document.getElementById("bar").addEventListener("click", (e) => { const t = e.target.closest("button"); if (!t) return; const { k, v } = t.dataset; if (k === "view") shell.show(v); else if (k === "theme") shell.theme(v); else if (k === "rm") RM = !RM; else if (k === "sound") S.sound = !S.sound; else S[k] = v; shell.sync(); t.blur(); });
    document.getElementById("cnt").addEventListener("change", (e) => { S.menu = ALL.slice(0, +e.target.value); E.isOpen && E.openAt(E.W / 2, E.H / 2); e.target.blur(); });
    document.getElementById("bgs").addEventListener("change", (e) => { shell.bg(e.target.value); e.target.blur(); });
    addEventListener("keydown", (e) => { if (shell.view === "overlay" && !e.defaultPrevented) E.key(e); });
    addEventListener("resize", () => { if (E.isOpen) E.place(E.mx, E.my, true); });
    RM0.addEventListener("change", () => { RM = RM0.matches; shell.sync(); });
    if (Q.has("auto")) { const fit = () => (E.fixedScale = Math.min(1, Math.min(innerWidth, innerHeight) / 2 / (E.D.extent + 12))); fit(); addEventListener("resize", fit); shell.auto(E); }
    addEventListener("message", (e) => { if (e.data && e.data.theme) shell.theme(e.data.theme); });
  },
  /** self-running demo for the gallery; stops as soon as a person moves the pointer over it */
  auto(E) {
    const cur = document.createElement("div"); cur.id = "cur"; cur.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 11.5-7 .8L8 21z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>`; document.body.appendChild(cur);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let x = 0, y = 0;
    let seen = true; new IntersectionObserver((e) => (seen = e[e.length - 1].isIntersecting)).observe(E.root);
    const idle = () => !E.user || performance.now() - E.user > 5000;
    const mv = async (tx, ty, ms) => { const x0 = x, y0 = y, t0 = performance.now(); for (; ;) { const t = clamp((performance.now() - t0) / ms, 0, 1), k = ease.io(t); x = lerp(x0, tx, k); y = lerp(y0, ty, k); cur.style.transform = `translate(${x - 4}px,${y - 2}px)`; if (!idle()) return; E.move(x, y); if (t >= 1) return; await wait(16); } };
    const at = (i, r) => { const a = E.ang(i), p = pol(r * (E.fixedScale || 1), a); return [E.cx + E.ox + p[0], E.cy + E.oy + p[1]]; };
    const pickR = DESIGN.meta.autoR || E.D.inner + 40;
    (async () => {
      const mode = S.mode; await wait(500);
      for (; ;) {
        cur.style.opacity = idle() ? 1 : 0; if (!idle() || !seen || document.hidden || E.W < 120 || E.H < 120) { S.mode = mode; await wait(400); continue; }
        S.mode = "click"; x = E.W / 2; y = E.H / 2; E.openAt(x, y); await wait(650);
        for (const i of [1, 0, 7, 6, 5]) if (idle()) { await mv(...at(i % E.items.length, pickR), 240); await wait(230); }
        if (idle()) { await mv(E.cx, E.cy, 200); await mv(...at(2, pickR), 260); await wait(380); }
        if (idle() && E.isOpen && !E.path.length && !DESIGN.meta.autoNoEnter) { E.press(x, y); await wait(600); }
        if (idle() && DESIGN.meta.autoTail) await DESIGN.meta.autoTail(E, mv, wait, idle);
        else for (const i of [1, 2]) if (idle()) { await mv(...at(i, pickR), 260); await wait(330); }
        if (idle() && E.isOpen) { E.press(x, y); await wait(1100); }
        if (idle() && E.isOpen) { E.close(); await wait(500); }
      }
    })();
  },
};
addEventListener("DOMContentLoaded", () => document.fonts.ready.then(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => 0)))).then(shell.start));
