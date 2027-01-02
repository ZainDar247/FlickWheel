/** Stitch: felt patches on linen. A needle sews around what you point at; when the seam closes, it opens. */
import type { Look } from "./engine";
import { arc, clamp, ease, el, esc, f1, lerp, motion, pol, prog, rnd, Spring, TAU } from "./kit";
import { face, words } from "./parts";
import { feltOf, FELT, inkOn, plain } from "./palette";

let uid = 0;
/** Something round, cut out by hand. `i` decides how it turned out. */
function blob(r: number, i: number): string {
  const n = 10, p = Array.from({ length: n }, (_, j) => pol(r * (1 + (rnd(i * 13 + j) - 0.5) * 0.07), (TAU * j) / n)), at = (j: number) => p[(j + n) % n];
  return `M${p[0].map(f1).join(" ")}${p.map((b, j) => { const a = at(j - 1), c = at(j + 1), e = at(j + 2); return `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`; }).join("")}Z`;
}
const spring = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

export const stitch: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, RP = 52 * cs + 82 * (o.ringWidth / 100), RS = RP + 64, LW = 57 * cs, LH = 37 * cs, id = `stitch${uid++}`, FAMILY = E.family("Grandstander,'Segoe UI',sans-serif");
  const sc = el("g", {}, E.g);
  sc.innerHTML = `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" class="l0"/><rect width="3" height="3" class="l1"/><rect x="3" y="3" width="3" height="3" class="l1"/><path d="M0 1.5H3M3 4.5H6" class="l2"/><path d="M4.5 0V3M1.5 3V6" class="l3"/></pattern></defs><path class="un" d="${blob(RS, 77)}" transform="translate(0 5)"/><path d="${blob(RS, 77)}" fill="url(#${id})"/><path class="he" d="${blob(RS - 10, 77)}"/><g class="is"></g><path class="sm1"/><path class="sm0"/><g class="hu"><rect class="hs" x="${f1(-LW + 1)}" y="${f1(-LH + 4)}" width="${f1(2 * LW)}" height="${f1(2 * LH)}"/><rect class="hf" x="${f1(-LW)}" y="${f1(-LH)}" width="${f1(2 * LW)}" height="${f1(2 * LH)}"/><rect class="hd" x="${f1(-LW + 5)}" y="${f1(-LH + 5)}" width="${f1(2 * LW - 10)}" height="${f1(2 * LH - 10)}"/><g class="t"></g></g>`
    + `<path class="sn" d="M-30 ${f1(LH + 9)}c20 -14 44 6 22 16s-30 -16 -4 -18s52 24 20 26s-8 -34 26 -20"/><g class="xs">${`<path d="M-5 -5L5 5M5 -5L-5 5"/>`.repeat(9)}</g><g class="nee"><path d="M0 0L-3 9L-2.6 34Q0 39 2.6 34L3 9Z"/><path class="ey" d="M0 27V33"/></g>`;
  const q = <T extends SVGElement>(s: string) => sc.querySelector<T>(s)!, its = q(".is"), text = q(".t"), seam = [q(".sm1"), q(".sm0")], needle = q(".nee"), snag = q(".sn"), crosses = q(".xs"), seen = new Spring(0, 500, 32);
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, fi = 0, errAt = -1e9, pr = 41, ups: Spring[] = [], dir = 1;
  const colour = (i: number) => { const it = E.items[i]; return it?.color ?? (it?.node ? feltOf(E.menu, it.node.id) : FELT[10]); };

  const build = () => {
    const n = E.items.length;
    pr = Math.min(42, RP * Math.sin(Math.PI / Math.max(4, n)) * 0.84);
    ups = E.items.map(() => new Spring(0, 520, 24));
    its.innerHTML = E.items.map((it, i) => {
      const pocket = it.folder && o.folderMarks, d = blob(pr, i), y = pr * 0.58;
      return `<g class="fe" style="--c:${esc(colour(i))}${it.color ? `;--oi:${inkOn(plain(it.color))}` : ""}"><path class="fs" d="${d}"/><path class="ff" d="${d}"/><path class="fu" d="${d}"/>${pocket ? `<path class="po" d="M${f1(-pr * 0.8)} ${f1(-pr * 0.46)}Q0 ${f1(-pr * 0.3)} ${f1(pr * 0.8)} ${f1(-pr * 0.46)}L${f1(pr * 0.66)} ${f1(-pr * 0.74)}Q0 ${f1(-pr * 1.1)} ${f1(-pr * 0.66)} ${f1(-pr * 0.74)}Z"/><circle class="bt" cy="${f1(-y)}" r="4.6"/><path class="bh" d="M-1.6 ${f1(-y - 1.6)}l3.2 3.2m0 -3.2l-3.2 3.2"/>` : ""}<path class="sg" d="${blob(pr - 5, i)}"/><g class="sy" transform="translate(0 ${pocket ? pr * 0.13 : 0})">${face(E, it, { w: pr * 2 - 14, size: 12, font: FAMILY, icon: pocket ? 19 : 22, sw: 2.3, n: pocket ? 1 : 2 })}</g></g>`;
    }).join("");
    mark(); say();
  };
  const mark = () => [...its.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const say = () => { text.innerHTML = words(E, { w: 2 * LW - 20, size: 15, sub: 11.5, font: FAMILY, err: "It snagged" }); snag.style.display = E.err ? "" : "none"; };

  return {
    inner: 52 * cs, extent: RS + 4, closeMs: 130, fireMs: 380,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9; if (E.now() - t < 1000) seen.snap(0); build(); },
    highlight() { mark(); say(); },
    level(d, _, t) { lt = t; dir = d === "out" ? -1 : 1; build(); },
    fire(i, t) { fireAt = t; fi = i; crosses.style.color = colour(i); },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      const k = E.hl === null ? 0 : fireAt ? 1 : E.dwell, out = closing ? ease.io(prog(now, closing, 120)) : fireAt ? ease.io(prog(now, fireAt, 120, 255)) : 0, p = ease.out5(prog(now, t0, 170)), e = now - errAt, g = prog(now, Math.max(lt, t0), 210);
      sc.setAttribute("opacity", f1(lerp(0.3, 1, p) * (1 - out)));
      sc.setAttribute("transform", `scale(${(lerp(0.93, 1, p) * (1 - 0.05 * out)).toFixed(3)})`);
      ([...its.children] as SVGElement[]).forEach((c, i) => {
        const u = ups[i], hot = i === E.hl, s = spring(clamp(g * 1.35 - i * 0.035, 0, 1)), [x, y] = pol(RP * lerp(dir < 0 && lt > 0 ? 1.2 : 0.72, 1, s), E.ang(i));
        u.to(hot ? 1 : 0); u.step(dt);
        const tight = fireAt && i === fi ? 1 - 0.16 * Math.sin(prog(now, fireAt, 190) * Math.PI) : 1, shake = hot && e < 320 && !motion.still ? Math.sin(e / 20) * 5 * (1 - e / 320) : 0;
        c.setAttribute("transform", `translate(${f1(x + shake)} ${f1(y - u.x * 3)}) scale(${(Math.max(0.05, lerp(0.6, 1, s)) * (1 + 0.06 * u.x) * tight).toFixed(3)}) rotate(${f1((rnd(i * 3) - 0.5) * 9 * (1 - u.x) * (E.items[i].folder ? 0.5 : 1))})`);
        c.children[0].setAttribute("transform", `translate(${f1(1 + 2 * u.x)} ${f1(3 + 6 * u.x)})`);
        c.style.opacity = f1(clamp(g * 3, 0, 1));
      });
      seen.to(E.hl === null || fireAt ? 0 : 1); seen.step(dt);
      if (E.hl !== null) {
        const R = pr + 9, a = E.ang(E.hl), c = pol(RP, a), start = a + Math.PI, w = start + Math.max(0.02, k) * TAU, tip = pol(R, w), up = ups[E.hl].x * 3;
        for (const s of seam) { s.setAttribute("d", arc(+f1(R), start, w)); s.setAttribute("transform", `translate(${f1(c[0])} ${f1(c[1] - up)})`); }
        needle.setAttribute("transform", `translate(${f1(c[0] + tip[0])} ${f1(c[1] + tip[1])}) rotate(${f1((w * 360) / TAU - 62)}) translate(0 ${f1(-16 + (k > 0 && k < 1 && !motion.still ? Math.sin(now / 45) * 4 : 0))})`);
      }
      for (const s of seam) s.style.opacity = E.hl === null ? "0" : "1";
      needle.style.opacity = E.hl === null ? "0" : f1(clamp(seen.x, 0, 1));
      crosses.style.opacity = "0";
      if (fireAt && !motion.still) {
        const z = ease.out(prog(now, fireAt, 300)), c = pol(RP, E.ang(fi));
        [...crosses.children].forEach((x, i) => { const d = pol(pr + 12 + 40 * z, (TAU * i) / 9); x.setAttribute("transform", `translate(${f1(c[0] + d[0])} ${f1(c[1] + d[1])}) scale(${f1(0.4 + 0.8 * z)}) rotate(${i * 20})`); });
        crosses.style.opacity = f1(1 - z * 0.6);
      }
    },
  };
};
