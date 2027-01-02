/** What swims and floats in the pond: a koi, lily pads and lotus petals. Used by the ring and by its Settings window. */
import { clamp, f1, lerp, set, TAU, thru } from "./kit";

const WIDTH = [3.6, 7.4, 8.6, 8.2, 7, 5.4, 3.8, 2.4, 1.2], N = WIDTH.length;
type Spot = [along: number, r: number, cls: string];
const SPOTS: Spot[] = [[0.16, 4.6, "k1"], [0.46, 5.4, "k1"], [0.62, 3, "k2"]];

/** A fish is a spine that follows its head, drawn as one outline. */
export class Koi {
  p: [number, number][];
  private a = 0; private v = 40; private ph = 0;
  private parts!: SVGElement[];
  constructor(x: number, y: number, private len = 62, private spots: Spot[] = SPOTS) { this.p = Array.from({ length: N }, (_, i) => [x - (i * len) / (N - 1), y]); }
  mount(g: SVGGElement) {
    g.innerHTML = `<path class="kh"/><path class="kf"/><path class="kb"/>${this.spots.map((s) => `<circle class="${s[2]}"/>`).join("")}<circle class="ke" r="1.1"/><circle class="ke" r="1.1"/>`;
    this.parts = [...g.children] as SVGElement[];
    return this;
  }
  /** Swim towards a point. */
  step(dt: number, tx: number, ty: number, fast = 1) {
    if (!dt) return;
    const h = this.p[0], far = Math.hypot(tx - h[0], ty - h[1]);
    let d = (Math.atan2(ty - h[1], tx - h[0]) - this.a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    this.v = lerp(this.v, clamp(far * 3.2, 26, 330) * fast, Math.min(1, dt * 5));
    this.a += clamp(d, -1, 1) * dt * (4 + this.v / 32);
    this.ph += dt * (4 + this.v / 15);
    const w = this.a + Math.sin(this.ph) * 0.22, s = this.len / (N - 1);
    h[0] += Math.cos(w) * this.v * dt; h[1] += Math.sin(w) * this.v * dt;
    for (let i = 1; i < N; i++) { const a = this.p[i - 1], b = this.p[i], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; b[0] = a[0] + ((b[0] - a[0]) / q) * s; b[1] = a[1] + ((b[1] - a[1]) / q) * s; }
  }
  draw() {
    const k = this.len / 66, P = this.p, W = WIDTH.map((w) => w * k);
    const along = (i: number) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], q = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / q, (a[1] - b[1]) / q]; };
    const left: [number, number][] = [], right: [number, number][] = [];
    P.forEach((p, i) => { const [x, y] = along(i); left.push([p[0] - y * W[i], p[1] + x * W[i]]); right.unshift([p[0] + y * W[i], p[1] - x * W[i]]); });
    const [hx, hy] = along(0), nose: [number, number] = [P[0][0] + hx * 5 * k, P[0][1] + hy * 5 * k], body = thru([nose, ...left, ...right, nose], 1.6) + "Z";
    const fin = (i: number, s: number, l: number) => {
      const [x, y] = along(i), p = P[i], b = W[i] * 0.7 * s, e = [p[0] - y * (b + l * s) - x * l * 0.9, p[1] + x * (b + l * s) - y * l * 0.9];
      return `M${f1(p[0] - y * b + x * 4 * k)} ${f1(p[1] + x * b + y * 4 * k)}Q${f1(e[0] + x * l)} ${f1(e[1] + y * l)} ${f1(e[0])} ${f1(e[1])}Q${f1(p[0] - y * b - x * 6 * k)} ${f1(p[1] + x * b - y * 6 * k)} ${f1(p[0] - y * b - x * 5 * k)} ${f1(p[1] + x * b - y * 5 * k)}Z`;
    };
    const [tx, ty] = along(N - 1), t = P[N - 1], ta = Math.atan2(-ty, -tx) + Math.sin(this.ph - 2.4) * 0.5, T = (r: number, a: number) => `${f1(t[0] + r * k * Math.cos(a))} ${f1(t[1] + r * k * Math.sin(a))}`, root = `${f1(t[0] + tx * 4)} ${f1(t[1] + ty * 4)}`;
    const tail = `M${root}Q${T(12, ta - 0.7)} ${T(23, ta - 0.42)}Q${T(12, ta)} ${T(20, ta + 0.45)}Q${T(10, ta + 0.8)} ${root}Z`, c = this.parts;
    c[0].setAttribute("d", body + tail);
    c[1].setAttribute("d", fin(2, 1, 11 * k) + fin(2, -1, 11 * k) + fin(5, 1, 5 * k) + fin(5, -1, 5 * k) + tail);
    c[2].setAttribute("d", body);
    this.spots.forEach((s, j) => { const q = s[0] * (N - 1), i = Math.floor(q), a = P[i], b = P[i + 1]; set(c[3 + j], { cx: f1(lerp(a[0], b[0], q - i)), cy: f1(lerp(a[1], b[1], q - i)), r: f1(s[1] * k) }); });
    [1, -1].forEach((s, j) => set(c[3 + this.spots.length + j], { cx: f1(P[0][0] - hy * 3.6 * s * k), cy: f1(P[0][1] + hx * 3.6 * s * k) }));
  }
}

/** A lily pad with its notch at angle `a`. */
export function padPath(r: number, a: number): string {
  const p = (q: number, rr = r) => `${f1(rr * Math.cos(q))} ${f1(rr * Math.sin(q))}`;
  return `M${p(a + 0.2)}A${f1(r)} ${f1(r)} 0 1 1 ${p(a - 0.2)}L${p(a, r * 0.3)}Z`;
}
export const veins = (r: number, a: number) => Array.from({ length: 9 }, (_, i) => { const q = a + 0.55 + (i * (TAU - 1.1)) / 8, c = Math.cos(q), s = Math.sin(q); return `M${f1(r * 0.22 * c)} ${f1(r * 0.22 * s)}L${f1(r * 0.9 * c)} ${f1(r * 0.9 * s)}`; }).join("");
/** A petal that points up from 0,0. */
export const petal = (r: number, w: number) => `M0 0C${f1(w)} ${f1(-r * 0.35)} ${f1(w * 0.9)} ${f1(-r * 0.75)} 0 ${f1(-r)}C${f1(-w * 0.9)} ${f1(-r * 0.75)} ${f1(-w)} ${f1(-r * 0.35)} 0 0Z`;
