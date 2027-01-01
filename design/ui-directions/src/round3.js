/* Shared by the third round. */
/** outline around two circles: a shadow, a wall, a stretched drop */
const hull2 = (x0, y0, r0, x1, y1, r1) => {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d <= Math.abs(r1 - r0) + .01) { const [x, y, r] = r1 > r0 ? [x1, y1, r1] : [x0, y0, r0]; return `M${f1(x - r)} ${f1(y)}A${f1(r)} ${f1(r)} 0 1 0 ${f1(x + r)} ${f1(y)}A${f1(r)} ${f1(r)} 0 1 0 ${f1(x - r)} ${f1(y)}Z`; }
  const a = Math.atan2(y1 - y0, x1 - x0), b = Math.acos((r0 - r1) / d), P = (x, y, r, q) => `${f1(x + r * Math.cos(q))} ${f1(y + r * Math.sin(q))}`;
  return `M${P(x0, y0, r0, a + b)}L${P(x1, y1, r1, a + b)}A${f1(r1)} ${f1(r1)} 0 ${b > Math.PI / 2 ? 1 : 0} 0 ${P(x1, y1, r1, a - b)}L${P(x0, y0, r0, a - b)}A${f1(r0)} ${f1(r0)} 0 ${b < Math.PI / 2 ? 1 : 0} 0 ${P(x0, y0, r0, a + b)}Z`;
};
/** outline around a handful of points */
const hullOf = (p) => { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (q) => { const h = []; for (const x of q) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], x) <= 0) h.pop(); h.push(x); } h.pop(); return h; }; return "M" + [...half(p), ...half(p.reverse())].map((x) => x.map(f1).join(" ")).join("L") + "Z"; };
/** a smooth line through points */
const thru = (p, k = .5) => { let d = `M${f1(p[0][0])} ${f1(p[0][1])}`; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; d += `C${f1(b[0] + (c[0] - a[0]) * k / 3)} ${f1(b[1] + (c[1] - a[1]) * k / 3)} ${f1(c[0] - (e[0] - b[0]) * k / 3)} ${f1(c[1] - (e[1] - b[1]) * k / 3)} ${f1(c[0])} ${f1(c[1])}`; } return d; };
/** where the pointer is, in the ring's own measure; with the keyboard: on the item */
const aim = (E, r) => E.source === "keys" ? (E.hl === null ? null : pol(r, E.ang(E.hl))) : E.dx === undefined ? null : [E.dx, E.dy];
/** words in the middle of a ring */
const words = (E, w, font, size, sub, o = {}) => { const it = E.items[E.hl], put = (a, b, c = "") => { const l = wrap(a, w, `${size}px ${font}`, 2), s = wrap(b, w - 4, `${sub}px ${font}`, o.n || 2), y = -((l.length * size * 1.05 + s.length * sub * 1.12) / 2) + size * .84; return `<text class="h1 ${c}" text-anchor="middle">${lines(l, y, size, 1.05)}</text><text class="h2" text-anchor="middle">${lines(s, y + l.length * size * 1.05 + 1, sub, 1.12)}</text>`; }; return E.err ? put(o.err || "Didn’t open", E.err, "er") : it ? put(it.label, it.sub) : E.folder ? put(E.folder.label, E.folder.children.length ? "Click to go back" : "Nothing in here yet") : `<g class="h2">${iconG("X", 20, 1.8)}</g>`; };
/* ---- Settings rooms ---- */
const MOUSE = [["", "Keys only"], ["middle", "Wheel"], ["back", "Back"], ["forward", "Forward"]], HOLD = [[false, "One press"], [true, "Press and hold"]], MODE = [["hover", "Resting"], ["click", "Clicking"]], ENTER = [["pointer", "Pointer returns to the middle"], ["ring", "Ring comes to the pointer"], ["none", "Nothing moves"]], THEME = [["light", "Light"], ["dark", "Dark"]];
const choice = (k, o, c = "") => `<span class="ch ${c}" role="radiogroup">${o.map(([v, l]) => `<button role="radio" aria-checked="${String(S[k]) === String(v)}" data-v="${k}:${v}">${l}</button>`).join("")}</span>`;
const acts = (o = {}) => `<button data-do="earlier">${o.a || "Earlier"}</button><button data-do="later">${o.b || "Later"}</button><button data-do="dup">${o.c || "Copy"}</button>${S.cur.p ? `<button data-do="out">Move out</button>` : ""}<button data-do="del">${o.d || "Delete"}</button>`;
const drop = (n, axis = "y") => `data-drop="before:${n.id}" data-axis="${axis}" ${isF(n) ? 'data-fo="1"' : ""}`;
/** every folder with the way to it, the ring first */
const folders = () => { const o = [{ n: null, l: S.menu, d: 0 }], go = (l, d, p) => l.forEach((n) => { if (isF(n)) { o.push({ n, l: n.children, d, p }); go(n.children, d + 1, n); } }); go(S.menu, 1, null); return o; };
const tw = (k) => (S[k] === true ? "on" : "");
/** drawing that keeps moving while Settings is open */
let roomTick = null; { let last = 0; const go = (t) => { requestAnimationFrame(go); const dt = Math.min(.034, (t - last) / 1000); last = t; if (roomTick && shell.view === "settings" && !document.hidden) roomTick(t, dt); }; requestAnimationFrame(go); }
const mouse = { x: 300, y: 120, on: false }; addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; });
/** a koi: a spine that follows its head, drawn as one outline */
class Koi {
  constructor(x, y, len = 62, spots = [[.16, 4.6, "k1"], [.46, 5.4, "k1"], [.62, 3, "k2"]]) { this.n = 9; this.len = len; this.p = Array.from({ length: this.n }, (_, i) => [x - i * len / (this.n - 1), y]); this.a = 0; this.v = 40; this.ph = 0; this.spots = spots; }
  mount(g) { g.innerHTML = `<path class="kh"/><path class="kf"/><path class="kb"/>${this.spots.map((s) => `<circle class="${s[2]}"/>`).join("")}<circle class="ke" r="1.1"/><circle class="ke" r="1.1"/>`; this.g = g; return this; }
  step(dt, tx, ty, fast = 1) {
    const h = this.p[0], want = Math.atan2(ty - h[1], tx - h[0]), far = Math.hypot(tx - h[0], ty - h[1]); let d = (want - this.a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    this.v = lerp(this.v, clamp(far * 3.2, 26, 330) * fast, Math.min(1, dt * 5)); this.a += clamp(d, -1, 1) * dt * (4 + this.v / 32); this.ph += dt * (4 + this.v / 15);
    const w = this.a + Math.sin(this.ph) * .22; h[0] += Math.cos(w) * this.v * dt; h[1] += Math.sin(w) * this.v * dt; const s = this.len / (this.n - 1);
    for (let i = 1; i < this.n; i++) { const a = this.p[i - 1], b = this.p[i], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; b[0] = a[0] + (b[0] - a[0]) / q * s; b[1] = a[1] + (b[1] - a[1]) / q * s; }
  }
  draw() {
    const W = [3.6, 7.4, 8.6, 8.2, 7, 5.4, 3.8, 2.4, 1.2].map((w) => w * this.len / 66), L = [], R = [], P = this.p, at = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(this.n - 1, i + 1)], q = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / q, (a[1] - b[1]) / q]; }, k = this.len / 66;
    P.forEach((p, i) => { const [x, y] = at(i); L.push([p[0] - y * W[i], p[1] + x * W[i]]); R.unshift([p[0] + y * W[i], p[1] - x * W[i]]); }); const [hx, hy] = at(0), nose = [P[0][0] + hx * 5 * k, P[0][1] + hy * 5 * k], body = thru([nose, ...L, ...R, nose], 1) + "Z";
    const fin = (i, s, l) => { const [x, y] = at(i), p = P[i], b = W[i] * .7 * s, e = [p[0] - y * (b + l * s) - x * l * .9, p[1] + x * (b + l * s) - y * l * .9]; return `M${f1(p[0] - y * b + x * 4 * k)} ${f1(p[1] + x * b + y * 4 * k)}Q${f1(e[0] + x * l)} ${f1(e[1] + y * l)} ${f1(e[0])} ${f1(e[1])}Q${f1(p[0] - y * b - x * 6 * k)} ${f1(p[1] + x * b - y * 6 * k)} ${f1(p[0] - y * b - x * 5 * k)} ${f1(p[1] + x * b - y * 5 * k)}Z`; };
    const [tx, ty] = at(this.n - 1), t = P[this.n - 1], sw = Math.sin(this.ph - 2.4) * .5, ta = Math.atan2(-ty, -tx) + sw, T = (r, a) => `${f1(t[0] + r * k * Math.cos(a))} ${f1(t[1] + r * k * Math.sin(a))}`, tail = `M${f1(t[0] + tx * 4)} ${f1(t[1] + ty * 4)}Q${T(12, ta - .7)} ${T(23, ta - .42)}Q${T(12, ta)} ${T(20, ta + .45)}Q${T(10, ta + .8)} ${f1(t[0] + tx * 4)} ${f1(t[1] + ty * 4)}Z`;
    const c = this.g.children; c[0].setAttribute("d", body + tail); c[1].setAttribute("d", fin(2, 1, 11 * k) + fin(2, -1, 11 * k) + fin(5, 1, 5 * k) + fin(5, -1, 5 * k) + tail); c[2].setAttribute("d", body);
    this.spots.forEach((s, j) => { const q = s[0] * (this.n - 1), i = Math.floor(q), a = P[i], b = P[i + 1]; set(c[3 + j], { cx: f1(lerp(a[0], b[0], q - i)), cy: f1(lerp(a[1], b[1], q - i)), r: f1(s[1] * k) }); });
    [1, -1].forEach((s, j) => set(c[3 + this.spots.length + j], { cx: f1(P[0][0] - hy * 3.6 * s * k), cy: f1(P[0][1] + hx * 3.6 * s * k) }));
  }
}
/** a lily pad with its notch turned to `a` */
const padPath = (r, a) => { const g = .2, p = (q, rr = r) => `${f1(rr * Math.cos(q))} ${f1(rr * Math.sin(q))}`; return `M${p(a + g)}A${r} ${r} 0 1 1 ${p(a - g)}L${p(a, r * .3)}Z`; };
const veins = (r, a) => Array.from({ length: 9 }, (_, i) => { const q = a + .55 + i * (TAU - 1.1) / 8; return `M${f1(r * .22 * Math.cos(q))} ${f1(r * .22 * Math.sin(q))}L${f1(r * .9 * Math.cos(q))} ${f1(r * .9 * Math.sin(q))}`; }).join("");
const petal = (r, w) => `M0 0C${f1(w)} ${f1(-r * .35)} ${f1(w * .9)} ${f1(-r * .75)} 0 ${f1(-r)}C${f1(-w * .9)} ${f1(-r * .75)} ${f1(-w)} ${f1(-r * .35)} 0 0Z`;
/** shapes cut from painted metal, all about 40 from their middle */
const LEAF = ["M-36 6C-40 -20 -14 -40 12 -36S42 -8 37 14S10 40 -12 36S-33 24 -36 6Z", "M-39 -8C-32 -36 2 -42 24 -31S42 8 30 26S-10 42 -28 27S-43 10 -39 -8Z", "M-30 -28C-10 -44 24 -38 35 -16S36 28 14 36S-30 36 -38 12S-43 -18 -30 -28Z", "M-40 0C-40 -25 -20 -38 4 -38S41 -20 40 3S20 39 -4 38S-40 22 -40 0Z"];
const PAINT = ["red", "ink", "yellow", "blue", "white"], paint = (i, d = 0) => PAINT[(i * 2 + d + (i >= 5 ? 1 : 0)) % 5];
