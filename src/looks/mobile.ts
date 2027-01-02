/** Mobile: a hanging sculpture of painted metal. It tips towards the pointer, and a weight slides down the wire until the shape lets go. */
import type { Look } from "./engine";
import { arc, clamp, ease, el, f1, lerp, motion, pol, prog, rnd, Spring, TAU } from "./kit";
import { aim, face, own, words } from "./parts";
import { paintOf, PAINTS } from "./palette";

/** Shapes cut from sheet metal, all about 40 from their middle. */
export const LEAVES = ["M-36 6C-40 -20 -14 -40 12 -36S42 -8 37 14S10 40 -12 36S-33 24 -36 6Z", "M-39 -8C-32 -36 2 -42 24 -31S42 8 30 26S-10 42 -28 27S-43 10 -39 -8Z", "M-30 -28C-10 -44 24 -38 35 -16S36 28 14 36S-30 36 -38 12S-43 -18 -30 -28Z", "M-40 0C-40 -25 -20 -38 4 -38S41 -20 40 3S20 39 -4 38S-40 22 -40 0Z"];

export const mobile: Look = (E) => {
  const { c: o } = E, R0 = 52 * (o.centreSize / 100), RP = R0 + 88 * (o.ringWidth / 100), FAMILY = E.family("Jost,'Century Gothic',sans-serif"), pull = o.pull / 100;
  const tx = new Spring(0, 90, 7), ty = new Spring(0, 90, 7), spread = new Spring(0, 190, 15);
  const sc = el("g", {}, E.g);
  sc.innerHTML = `<g class="ws"></g><circle class="bl" r="8"/><g class="ps"></g><g class="hu"><circle r="${f1(R0)}" class="sd" cy="6"/><circle r="${f1(R0)}" class="hf"/><g class="t"></g><path class="pr"/></g>`;
  const q = <T extends SVGElement>(s: string) => sc.querySelector<T>(s)!, wires = q(".ws"), pieces = q(".ps"), hub = q(".hu"), ball = q(".bl"), text = q(".t"), ring = q(".pr");
  let t0 = 0, closing = 0, fireAt = 0, fi = 0, ks = 1, arms: { swing: Spring; size: Spring; wires: SVGElement[]; g: Element; turning: Element[]; shade: Element; face: Element }[] = [];

  const build = () => {
    const n = E.items.length;
    ks = Math.min(1.04, (RP * Math.sin(Math.PI / Math.max(4, n)) * 0.9) / 41);
    wires.innerHTML = E.items.map(() => `<path class="wo"/><path class="wi"/>`).join("");
    pieces.innerHTML = E.items.map((it, i) => {
      const d = LEAVES[i % 4], paint = it.node ? paintOf(E.menu, it.node.id) : "white";
      return `<g class="pc ${paint}"${own(it)}><path class="sd" d="${d}"/><path class="sh" d="${d}"/>${it.folder && o.folderMarks ? `<g class="kid"><path d="M-17 0H17" class="wi"/>${[-17, 0, 17].map((x, j) => `<path d="M${x} 0V6" class="wi"/><circle cx="${x}" cy="10" r="5.2" class="${PAINTS[(j * 2 + i) % 5]}"/>`).join("")}</g>` : ""}<g class="c">${face(E, it, { w: 66, size: 13, font: FAMILY, icon: 22, sw: 1.9 })}</g></g>`;
    }).join("");
    arms = [...pieces.children].map((g, i) => ({ swing: new Spring(0, 130, 5.5), size: new Spring(1, 420, 20), wires: [wires.children[i * 2], wires.children[i * 2 + 1]] as SVGElement[], g, shade: g.children[0], turning: [...g.children].filter((c) => c.matches(".sh, .kid")), face: g.lastElementChild! }));
    mark(); say();
  };
  const mark = () => [...pieces.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const say = () => { text.innerHTML = words(E, { w: R0 * 1.62, size: 17, sub: 12.5, font: FAMILY, err: "Off balance" }); };
  const kick = (s: Spring, v: number) => { if (!motion.still) s.v += v * Math.min(1.5, pull); };

  return {
    inner: R0, extent: RP + 56, closeMs: 140, fireMs: 380,
    open(t) {
      const late = E.now() - t > 1000;
      t0 = t; closing = fireAt = 0;
      build();
      if (late || E.embed || motion.still) spread.snap(1); else { spread.snap(0.35); spread.to(1); tx.snap(0); ty.snap(0); kick(tx, 2); }
    },
    highlight(i) { mark(); say(); if (i !== null) arms.forEach((a, j) => kick(a.swing, j === i ? 2.2 : (rnd(j + i) - 0.5) * 1.6)); },
    level(dir, a) { build(); spread.snap(dir === "out" ? 1.35 : 0.1); spread.to(1); const [x, y] = pol(4, a); kick(ty, x); kick(tx, -y); },
    fire(i, t) { fireAt = t; fi = i; },
    close(t) { closing = t; },
    error(i) { kick(arms[i].swing, 16); kick(tx, 5); say(); },
    frame(now, dt) {
      const A = aim(E, RP - 20), k = E.hl === null ? 0 : fireAt ? 1 : E.dwell, s = motion.still ? 0 : now / 1000, out = closing ? ease.io(prog(now, closing, 130)) : 0, p = ease.out(prog(now, t0, 130)), lean = 0.3 * pull;
      if (fireAt) { const [x, y] = pol(0.34 * pull, E.ang(fi)); ty.to(-x); tx.to(y); } // rid of a weight, it tips the other way
      else if (A) { const m = Math.max(1, Math.hypot(A[0], A[1]) / RP) * RP; ty.to((A[0] / m) * lean); tx.to((-A[1] / m) * lean); }
      else { ty.to(0.03 * pull * Math.sin(s * 0.9)); tx.to(0.03 * pull * Math.cos(s * 0.7)); }
      tx.step(dt); ty.step(dt); spread.step(dt);
      const place = (r: number, a: number): [number, number, number] => { const [x, y] = pol(r, a), z = 1 + (x * Math.sin(ty.x) - y * Math.sin(tx.x)) / 560; return [x * Math.cos(ty.x) * z, y * Math.cos(tx.x) * z, z]; };
      const drop = fireAt ? prog(now, fireAt, 380) : 0, fade = fireAt ? ease.io(prog(now, fireAt, 150, 220)) : 0;
      sc.setAttribute("opacity", f1(lerp(0.2, 1, p) * (1 - out) * (1 - fade)));
      arms.forEach((m, i) => {
        const a = E.ang(i) + 0.03 * Math.min(1, pull) * Math.sin(s * 0.8 + i * 1.7), b = place(RP * Math.max(0.05, spread.x), a), hot = i === E.hl, falls = fireAt > 0 && i === fi;
        m.swing.to(0.05 * Math.min(1, pull) * Math.sin(s + i * 2.3)); m.swing.step(dt);
        m.size.to(hot ? 1.1 : 1); m.size.step(dt);
        const turn = m.swing.x * 60 + (falls ? drop * 50 : 0), mid = place(RP * 0.55 * spread.x, a + 0.09), h = pol(R0 - 8, a), w = `M${f1(h[0])} ${f1(h[1])}Q${f1(mid[0])} ${f1(mid[1])} ${f1(b[0])} ${f1(b[1])}`;
        for (const x of m.wires) { x.setAttribute("d", w); x.style.opacity = falls ? f1(1 - drop) : "1"; }
        m.g.setAttribute("transform", `translate(${f1(b[0])} ${f1(b[1] + (falls ? 700 * drop * drop : 0))}) scale(${(b[2] * m.size.x * ks * clamp(spread.x, 0.3, 1.05)).toFixed(3)})`);
        m.shade.setAttribute("transform", `translate(${f1(3 - ty.x * 14)} ${f1(7 + tx.x * 14)}) rotate(${f1(turn)})`);
        for (const x of m.turning) x.setAttribute("transform", `${x.matches(".kid") ? "translate(0 36) " : ""}rotate(${f1(turn)})`);
        m.face.setAttribute("transform", `rotate(${f1(turn * 0.35)})`);
        if (hot) { const t = lerp(0.3, 1, k), u = 1 - t; ball.setAttribute("transform", `translate(${f1(u * u * h[0] + 2 * u * t * mid[0] + t * t * b[0])} ${f1(u * u * h[1] + 2 * u * t * mid[1] + t * t * b[1])})`); }
      });
      ball.style.display = E.hl === null || fireAt ? "none" : "";
      hub.setAttribute("transform", `translate(${f1(-ty.x * 8)} ${f1(tx.x * 8)})`);
      ring.setAttribute("d", k > 0.01 ? arc(+f1(R0 - 4), 0, k * TAU) : "");
    },
  };
};
