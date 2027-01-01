/** Ferro: the ring is a dark liquid and the pointer is a magnet. A small spring simulation of one closed outline. */
import type { Look } from "./engine";
import { showsName, symbol } from "./items";
import { angOf, clamp, cut, ease, el, f1, iconG, lerp, lines, near, pol, prog, Spring, TAU, motion, wrap } from "./kit";

const N = 180, INSET = 5;

export const ferro: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, wide = o.ringWidth / 100, is = o.iconSize / 100, ts = o.textSize / 100, ct = o.centreText / 100, sw = 1.8 * (o.iconStroke / 100), strength = o.pull / 100;
  const RI = 58 * cs + 50 * wide, BASE = 58 * cs + 92 * wide, FAMILY = E.family("Rubik,'Segoe UI',sans-serif"), F = (s: number, w = 600) => `${w} ${s * ct}px ${FAMILY}`;
  const r = new Float32Array(N).fill(BASE), v = new Float32Array(N), T = new Float32Array(N);
  const mag = new Spring(0, 700, 44), pull = new Spring(0, 520, 25);
  E.px = new Spring(0, 520, 34); E.py = new Spring(0, 520, 34);
  const sc = el("g", {}, E.g), body = el("path", { class: "e-body" }, sc);
  const dark = Array.from({ length: 6 }, (_, i) => el("path", { class: "e-rim", style: `stroke:color-mix(in srgb,var(--liq),var(--und) ${(i + 1) * 16}%);stroke-width:8` }, sc));
  const rims = Array.from({ length: 14 }, (_, i) => el("path", { class: "e-rim", style: `stroke:color-mix(in srgb,var(--liq),var(--rim) ${(i + 1) * 7}%);stroke-width:${2.5 + i * 0.16}` }, sc));
  const hot = el("path", { class: "e-hot" }, sc), icons = el("g", {}, sc), mid = el("g", {}, sc);
  let t0 = 0, closing = 0, fireAt = 0, errAt = -1e9, push: Spring[] = [];

  const say = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    const text = (a: string, b: string, cls = "") => { const l = wrap(a, 104 * cs, F(18), 2), y = l.length > 1 ? -10 : -1; mid.innerHTML = `<text class="e-t ${cls}" text-anchor="middle">${lines(l, y * ct, 18 * ct, 1.1)}</text><text class="e-s" text-anchor="middle">${o.details ? lines(wrap(b, 98 * cs, F(12, 400), 2), (y + l.length * 19) * ct, 12 * ct) : ""}</text>`; };
    if (E.err) text("Didn’t open", E.err, "er");
    else if (it) text(it.label, it.sub);
    else if (E.folder) text(E.folder.label ?? E.folder.id, E.folder.children!.length ? "Click to go back" : "Nothing in it yet");
    else mid.innerHTML = `<g class="e-s">${iconG("X", 20, 2)}</g>`;
    [...icons.children].forEach((c, i) => c.classList.toggle("on", i === E.hl));
    icons.classList.toggle("some", E.hl !== null);
  };
  const build = () => {
    const n = E.items.length, room = Math.min(86 * Math.max(1, wide), (TAU * RI) / n - 8);
    push = E.items.map(() => new Spring(0, 800, 36));
    icons.innerHTML = E.items.map((it) => {
      const sym = symbol(it, 23 * is, sw, E.images), name = n < 10 && (showsName(it) || !sym);
      return `<g class="e-it"><g transform="translate(0 ${name ? f1(-9 * ts) : 0})">${sym || (name ? "" : symbol(it, 20 * is, sw, E.images, true))}</g>${name ? `<text text-anchor="middle">${lines([cut(it.label, room, `${o.weight} ${12.5 * ts}px ${FAMILY}`)], sym ? 11.5 * is + 6.5 * ts : 4, 12.5 * ts)}</text>` : ""}`
        + (it.folder && o.folderMarks ? `<g class="dots" transform="translate(0 ${f1(name ? 11.5 * is + 15.5 * ts : 7 + 12 * is)})"><circle cx="-5" r="1.6"/><circle r="1.6"/><circle cx="5" r="1.6"/></g>` : "") + "</g>";
    }).join("");
    say();
  };
  const curve = (x: number[], y: number[]) => {
    let d = `M${f1((x[N - 1] + x[0]) / 2)} ${f1((y[N - 1] + y[0]) / 2)}`;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; d += `Q${f1(x[i])} ${f1(y[i])} ${f1((x[i] + x[j]) / 2)} ${f1((y[i] + y[j]) / 2)}`; }
    return d + "Z";
  };

  return {
    inner: 58 * cs, extent: BASE + 46 * Math.max(0.3, strength), closeMs: 130, fireMs: 240,
    open(t) {
      t0 = t; closing = fireAt = 0; errAt = -1e9;
      // a drop lands and settles; a redraw starts settled
      const drop = !motion.still && !E.embed && E.now() - t < 1000;
      for (let i = 0; i < N; i++) { r[i] = drop ? 26 : BASE; v[i] = drop ? 2300 + 260 * Math.sin(i * 0.21) + 180 * Math.sin(i * 0.63) : 0; }
      pull.snap(0);
      build();
    },
    highlight(i, prev) {
      if (i !== null) { const a = E.ang(i); if (prev === null) mag.snap(a); else mag.to(near(a, mag.t)); pull.to(1); hot.style.stroke = E.items[i].color ?? ""; } else pull.to(0);
      say();
    },
    level(_, __, t) {
      t0 = t;
      pull.snap(0);
      if (!motion.still) {
        // the drop pulls itself loose from where the ring was and re-forms here
        const bx = E.px.x - E.cx, by = E.py.x - E.cy, dist = Math.min(170, Math.hypot(bx, by) / E.scale), back = angOf(bx, by);
        if (dist > 8) { E.px.snap(E.cx); E.py.snap(E.cy); }
        for (let i = 0; i < N; i++) {
          const c = dist > 8 ? Math.max(0, Math.cos(near((TAU * i) / N - back, 0))) : 0;
          r[i] = dist > 8 ? 62 + dist * 1.15 * Math.pow(c, 5) : 74;
          v[i] = dist > 8 ? 1500 * (1 - c * c) : 1400;
        }
      }
      build();
    },
    fire(_, t) { fireAt = t; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      const still = motion.still, fz = fireAt ? prog(now, fireAt, 230) : 0, cz = closing ? prog(now, closing, 125) : 0;
      mag.step(dt); pull.step(dt);
      const half = Math.min(0.42, (TAU / E.items.length / 2) * 1.1), dw = E.dwell;
      const amp = pull.x * (40 + 34 * dw) * strength + (fireAt ? 80 * Math.sin((Math.min(1, fz * 1.6) * Math.PI) / 2) : 0);
      const size = fireAt ? lerp(BASE, 8, ease.io(fz)) : closing ? lerp(BASE, 0, ease.io(cz)) : BASE;
      // the bulge sits on the item, leaning a little towards the pointer
      const ptr = E.source === "pointer" && E.hl !== null && !E.embed ? near(angOf(E.dx, E.dy), mag.x) : mag.x, lean = clamp(ptr - mag.x, -half, half) * 0.5;
      const bristle = clamp(1 - (now - errAt) / 520, 0, 1), tm = now / 1000, calm = still || E.embed;
      for (let i = 0; i < N; i++) {
        const a = (TAU * i) / N, d = near(a - mag.x - lean, 0), e = Math.exp(-Math.pow(Math.abs(d) / half, 1.7)), env = Math.exp((-d * d) / 0.42), tooth = Math.pow(0.5 + 0.5 * Math.cos(d * 24), 3);
        T[i] = size + amp * e + pull.x * (still ? 0 : 9 * dw) * tooth * env * (1 - e) - pull.x * 7 * (1 - env)
          + (still ? 0 : bristle * 24 * Math.pow(0.5 + 0.5 * Math.cos(a * 30), 3)) + (calm ? 0 : 1.1 * Math.sin(a * 3 + tm * 1.7) + 0.8 * Math.sin(a * 5 - tm * 1.3));
      }
      if (still) r.set(T);
      else {
        const fast = fireAt || closing, K = fast ? 1900 : 1150, C = fast ? 80 : 38, W = 2400;
        let s = Math.max(1, Math.ceil(dt / 0.004));
        const h = dt / s;
        while (s--) {
          for (let i = 0; i < N; i++) v[i] += (K * (T[i] - r[i]) - C * v[i] + W * (r[(i + 1) % N] + r[(i + N - 1) % N] - 2 * r[i])) * h;
          for (let i = 0; i < N; i++) r[i] = Math.max(1, r[i] + v[i] * h);
        }
      }
      const X: number[] = [], Y: number[] = [], nx: number[] = [], ny: number[] = [];
      for (let i = 0; i < N; i++) { const p = pol(r[i], (TAU * i) / N); X.push(p[0]); Y.push(p[1]); }
      body.setAttribute("d", curve(X, Y));
      // light falls from the top left: the brightness of the rim follows the slope of the surface
      for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, tx = X[b] - X[a], ty = Y[b] - Y[a], l = Math.hypot(tx, ty) || 1; nx.push(ty / l); ny.push(-tx / l); }
      const lit: string[] = Array(rims.length).fill(""), dim: string[] = Array(dark.length).fill("");
      let glow = "";
      const P = (i: number, q: number) => `${f1(X[i] - nx[i] * q)} ${f1(Y[i] - ny[i] * q)}`;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, li = Math.max(0, -nx[i] * 0.6 - ny[i] * 0.8), lo = Math.max(0, nx[i] * 0.6 + ny[i] * 0.8);
        const q = Math.min(13, Math.floor((Math.pow(li, 2.6) + 0.28 * Math.pow(lo, 5)) * 14.4 - 0.4)), u = Math.min(5, Math.floor((lo - 0.15) * 7));
        if (q >= 0) lit[q] += `M${P(i, INSET)}L${P(j, INSET)}`;
        if (u >= 0) dim[u] += `M${P(i, 8)}L${P(j, 8)}`;
        if (pull.x > 0.05 && Math.abs(near((TAU * i) / N - mag.x - lean, 0)) < half * (0.35 + 0.9 * dw)) glow += `M${P(i, INSET)}L${P(j, INSET)}`;
      }
      rims.forEach((p, i) => p.setAttribute("d", lit[i]));
      dark.forEach((p, i) => p.setAttribute("d", dim[i]));
      hot.setAttribute("d", glow);
      hot.style.opacity = String(clamp(pull.x, 0, 1));
      const lp = still ? 1 : ease.out(prog(now, t0, 110)), gone = fireAt ? 1 - prog(now, fireAt, 110, 40) : 1 - clamp(cz * 1.8, 0, 1);
      icons.setAttribute("opacity", f1(lp * gone));
      mid.setAttribute("opacity", f1(lp * gone));
      sc.setAttribute("opacity", f1(fireAt ? 1 - prog(now, fireAt, 50, 185) : 1));
      [...icons.children].forEach((c, i) => {
        const s = push[i].to(i === E.hl ? 1 : 0);
        s.step(dt);
        const k = (((Math.round((E.ang(i) / TAU) * N) % N) + N) % N), ride = clamp(((r[(k + 3) % N] + r[(k + N - 3) % N]) / 2 - BASE) * 0.5, -26, 34);
        const [x, y] = pol(Math.max(20, lerp(RI * 0.7, RI, lp) + ride), E.ang(i));
        c.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) scale(${(1 + 0.13 * s.x).toFixed(3)})`);
      });
    },
  };
};
