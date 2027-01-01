/** Riot: a photocopied zine. Torn shards, letters cut out one by one, and movement in hard jumps. */
import type { Look } from "./engine";
import { showsName, symbol } from "./items";
import { clamp, el, esc, f1, lines, motion, pol, poly, rnd, TAU, textW, wrap } from "./kit";

const at = (r: number, a: number) => pol(r, a).map(f1).join(" ");
/** The typefaces the letters are cut from, and how wide each one is. */
const CUTS: [font: string, stretch: string, width: number][] = [["800 {}px Archivo", "70%", 0.8], ["900 {}px Georgia,serif", "", 1], ["800 {}px Archivo", "122%", 1.16], ["700 {}px 'Courier New',monospace", "", 1], ["800 {}px Archivo", "62%", 0.72]];
const star = (x: number, y: number, r: number, seed: number, n = 13) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = (TAU * i) / (n * 2) + seed, q = r * (i % 2 ? 0.76 + 0.1 * rnd(i + seed * 9) : 1 + 0.18 * rnd(i * 3 + seed)); return [x + q * Math.sin(a) * 1.25, y - q * Math.cos(a) * 0.86] as [number, number]; }));

export const riot: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, wide = o.ringWidth / 100, is = o.iconSize / 100, ts = o.textSize / 100, ct = o.centreText / 100, sw = 2.5 * (o.iconStroke / 100);
  const R0 = 66 * cs, R1 = R0 + 110 * wide, MID = R0 + 70 * wide, FAMILY = E.family("Archivo,'Segoe UI',sans-serif"), NAME = `${o.weight} ${12.2 * ts}px ${FAMILY}`, SUB = `800 ${11.5 * ct}px ${FAMILY}`, W = 140 * cs;
  const sc = el("g", {}, E.g), dots = el("g", { class: "r-dots" }, sc), shards = el("g", {}, sc), hub = el("g", { class: "r-h" }, sc), burst = el("g", { class: "r-b" }, sc);
  const far = R1 + 24, steps = Math.ceil(far / 10.5);
  let d = "";
  for (let y = -steps; y <= steps; y++) for (let x = -steps; x <= steps; x++) {
    const X = x * 10.5 + (y % 2 ? 5.2 : 0), Y = y * 10.5, r = Math.hypot(X, Y), s = 4.9 * clamp((far + 8 - r) / 62, 0, 1);
    if (r < far && s > 0.7) d += `M${f1(X - s)} ${f1(Y)}a${f1(s)} ${f1(s)} 0 1 0 ${f1(2 * s)} 0a${f1(s)} ${f1(s)} 0 1 0 ${f1(-2 * s)} 0`;
  }
  dots.innerHTML = `<path d="${d}"/>`;
  hub.innerHTML = `<path class="b1" d="${star(3, 5, 63 * cs, 0.3)}"/><path class="b2" d="${star(0, 0, 59 * cs, 0.1)}"/><g class="wo"></g>`;
  const sun = hub.querySelector(".b2")!, word = hub.querySelector(".wo")!;
  let t0 = 0, lt = -1e9, chosenAt = 0, closing = 0, fireAt = 0, fi = 0, errAt = -1e9, half = 0.3, said = "", parts: { back: Element; face: Element; in: Element }[] = [];

  /** Torn outline of one shard; `k` blows it up. */
  const shard = (i: number, a: number, k: number) => {
    const h = half * (1 + 0.16 * k), j = (n: number, s: number) => (rnd(i * 13 + n) - 0.5) * s, r = R1 + 26 * k;
    return `M${at(R0 - 4 + j(1, 10) - 6 * k, a - h * (0.95 + j(2, 0.12)))}L${at(r - 8 + j(3, 20), a - h + j(4, 0.05))}L${at(r + 4 + j(5, 14), a - h * 0.3)}L${at(r - 10 + j(6, 12), a + h * 0.25)}L${at(r + 2 + j(7, 18), a + h + j(8, 0.05))}L${at(R0 - 2 + j(9, 10) - 6 * k, a + h * (0.95 + j(10, 0.12)))}Z`;
  };
  const build = () => {
    const n = E.items.length;
    half = Math.min(0.62, (Math.PI / n) * 0.95);
    shards.innerHTML = E.items.map((it, i) => {
      const sym = symbol(it, 25 * is, sw, E.images), name = n < 11 && (showsName(it) || !sym);
      return `<g class="r-s v${i % 3}"${it.color ? ` style="--own:${esc(it.color)}"` : ""}><path class="bk"/><path class="fa"/><g class="in"><g transform="rotate(${f1((rnd(i * 5 + 2) - 0.5) * 9)})"><g transform="translate(0 ${name ? f1(-10 * ts) : 0})">${sym || (name ? "" : symbol(it, 23 * is, sw, E.images, true))}</g>${name ? `<text text-anchor="middle">${lines(wrap(it.label.toLocaleUpperCase(), Math.min(98, 2 * (MID - 2) * Math.sin(half) - 4), NAME, 2), sym ? 12.5 * is + 8.5 * ts : 4, 14 * ts, 1)}</text>` : ""}`
        + `${it.folder && o.folderMarks ? `<path class="pl" transform="translate(${f1(name ? 20 * is : 15 * is)} ${f1(-20 * is)})" d="M0 0h5v-5h4v5h5v4h-5v5h-4v-5h-5z"/>` : ""}</g></g></g>`;
    }).join("");
    parts = [...shards.children].map((g) => ({ back: g.children[0], face: g.children[1], in: g.children[2] }));
    mark(); say();
  };
  const mark = () => [...shards.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
  /** Every letter on its own scrap of paper. */
  const cutout = (s: string): [string, number] => {
    let l = [...s];
    if (l.length > 20) l = [...l.slice(0, 19), "…"];
    const sp = l.length > 8 ? l.indexOf(" ") : -1, ws = sp > 0 ? [l.slice(0, sp), l.slice(sp + 1)] : [l], most = Math.max(1, ...ws.map((w) => w.length)), size = clamp(W / most / 0.72, 14, (ws.length > 1 ? 27 : 36) * cs) * Math.min(1.15, ct);
    let y = ws.length > 1 ? -size * 0.42 : size * 0.2, out = "", q = 0;
    for (const w of ws) {
      const cs2 = w.map((ch, i) => { const f = (i * 3 + w.length + i * i) % 5, t = f % 2 ? ch.toLocaleLowerCase() : ch.toLocaleUpperCase(); return { t, f, w: Math.max(size * 0.36, textW(t, CUTS[f][0].replace("{}", String(size))) * CUTS[f][2]) + size * 0.2 }; });
      const sum = cs2.reduce((a, b) => a + b.w, 0), k = Math.min(1, (W - 2) / sum);
      let x = (-sum * k) / 2;
      cs2.forEach(({ t, f, w: cw }, i) => {
        const cx = x + (cw * k) / 2, turn = (rnd(q++ * 7 + w.length) - 0.5) * 15, h = size * 1.12, v = cw * 0.98;
        x += cw * k;
        if (t === " ") return;
        out += `<g class="c${(i + w.length) % 4}" transform="translate(${f1(cx)} ${f1(y + (rnd(q * 3) - 0.5) * size * 0.16)}) rotate(${f1(turn)}) scale(${f1(k)})"><path class="p" d="${poly([[-v / 2, -h * 0.84], [v / 2 + 1, -h * 0.8], [v / 2 - 1, h * 0.24], [-v / 2 + 1, h * 0.28]])}"/><text text-anchor="middle" style="font:${CUTS[f][0].replace("{}", f1(size))};font-stretch:${CUTS[f][1] || "normal"}">${esc(t)}</text></g>`;
      });
      y += size * 1.16;
    }
    return [out, ws.length > 1 ? size * 1.21 : size * 0.6];
  };
  const say = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    const [a, b] = E.err ? ["Nope", E.err] : it ? [it.label, o.details ? it.sub : ""] : E.folder ? [E.folder.label ?? E.folder.id, E.folder.children!.length ? "Click to get out" : "Nothing in here"] : ["Go", E.items[0]?.kind === "add" ? "Nothing in here" : "Point at it"];
    if (a + "\n" + b === said) return;
    said = a + "\n" + b;
    const [l, y] = cutout(a), h = 16 * ct;
    word.innerHTML = l + `<g class="ta" transform="translate(0 ${f1(y + 9)}) rotate(-2)">${(b ? wrap(b.toLocaleUpperCase(), 124 * cs, SUB, 2) : []).map((s, i) => { const w = textW(s, SUB) + 14; return `<rect x="${f1(-w / 2)}" y="${f1(i * h - 1)}" width="${f1(w)}" height="${f1(h + 1)}"/><text text-anchor="middle" y="${f1(i * h + 12 * ct)}">${esc(s)}</text>`; }).join("")}</g>`;
  };
  // drawn "on threes": positions change in steps, but a choice never waits for them
  const step = (now: number, t: number, ms: number) => (motion.still ? 3 : now < t ? 0 : Math.min(3, Math.floor(((now - t) / ms) * 3) + 1));

  return {
    inner: 48 * cs, extent: R1 + 30, closeMs: 100, fireMs: 290,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9; said = ""; build(); },
    highlight() { mark(); say(); chosenAt = E.now(); },
    level(_, __, t) { lt = t; said = ""; build(); },
    fire(i, t) { fireAt = t; fi = i; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now) {
      const p = step(now, t0, 110), l = step(now, lt, 110) / 3, out = closing ? step(now, closing, 95) / 3 : 0, since = fireAt ? now - fireAt : -1, still = motion.still || E.embed, j = (k: number) => (still ? 0 : rnd(Math.floor(now / 110) * 3 + k) - 0.5);
      sc.setAttribute("transform", `scale(${([0.8, 0.8, 1.07, 1][p] * (1 - 0.25 * out)).toFixed(3)}) rotate(${p < 3 ? -5 : f1(out * 7)})`);
      sc.style.opacity = out >= 1 || since > 270 ? "0" : "1";
      dots.setAttribute("transform", `rotate(${f1(-8 + (E.hl ?? 0) * 7)})`);
      const hit = step(now, chosenAt, 75), pop = [0.5, 0.5, 1.35, 1][hit], shake = now - errAt < 320 && !motion.still ? (Math.floor((now - errAt) / 40) % 2 ? 7 : -7) : 0;
      parts.forEach((q, i) => {
        const on = i === E.hl, a = E.ang(i), k = on ? pop : 0, out1 = shard(i, a, k), dw = on ? (fireAt ? 1 : E.dwell) : 0;
        q.back.setAttribute("d", dw > 0 ? shard(i, a, k + 0.15 + (Math.ceil(dw * 5) / 5) * 0.95 * (o.line / 100)) : out1);
        q.back.setAttribute("transform", on ? `translate(${f1(3 + j(i) * 3)} ${f1(5 + j(i + 1) * 3)})` : "translate(2 3.5)");
        q.face.setAttribute("d", out1);
        const [x, y] = pol(MID + 8 * k, a);
        q.in.setAttribute("transform", `translate(${f1(x + (on ? shake : 0))} ${f1(y)}) scale(${on ? 1.17 : 1}) rotate(${on ? f1(j(i) * 7) : 0})`);
        shards.children[i].setAttribute("transform", l < 1 ? `translate(${at((l - 1) * 50, a)})` : "");
      });
      sun.setAttribute("transform", `rotate(${E.hl === null ? 0 : E.hl * 16 + (hit < 3 ? 12 : 0)})`);
      word.setAttribute("transform", `translate(${shake} 0) scale(${hit < 3 ? 1.12 : 1})`);
      if (since >= 0 && !motion.still) {
        const [x, y] = pol(1, E.ang(fi)), L = (R1 + 74) * (since < 45 ? 0.3 : since < 90 ? 0.8 : 1), w = 46 * (since < 140 ? 1 : since < 200 ? 0.5 : 0.15), q = (s: number, u: number): [number, number] => [x * s - y * u, y * s + x * u];
        burst.innerHTML = `<path class="sl2" d="${poly([q(-L, -w * 0.2), q(0, -w * 1.25), q(L * 1.1, -4), q(0, w * 1.1)])}"/><path class="sl" d="${poly([q(-L * 0.9, 0), q(0, -w), q(L, 0), q(0, w * 0.8)])}"/>`;
      } else if (burst.firstChild) burst.innerHTML = "";
    },
  };
};
