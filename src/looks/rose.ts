/** Rose: a rose window at night. Pointing at a pane lets the light through it. */
import type { Look } from "./engine";
import { showsName, symbol, type RingItem } from "./items";
import { clamp, cut, ease, el, f1, iconG, lerp, lines, motion, pol, prog, rnd, Spring, TAU, textW, wrap } from "./kit";
import { glassOf, inkOn, plain } from "./palette";

let uid = 0;
const at = (r: number, a: number) => pol(r, a).map(f1).join(" ");

export const rose: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, wide = o.ringWidth / 100, is = o.iconSize / 100, ts = o.textSize / 100, ct = o.centreText / 100, sw = 2 * (o.iconStroke / 100), vivid = o.vivid / 100;
  const HUB = 49 * cs, R0 = HUB + 13, R1 = R0 + 106 * wide, MID = R0 + 64 * wide, FAMILY = E.family("Grenze,Georgia,serif"), BIG = E.family("Gotisch,Georgia,serif"), NAME = `${o.weight} ${15.5 * ts}px ${FAMILY}`;
  const id = `rose${uid++}`, sc = el("g", {}, E.g), beam = el("g", {}, sc), frame = el("g", { class: "w-d" }, sc), panes = el("g", {}, sc), hub = el("g", { class: "w-hub" }, sc);
  const ticks = 48, foil = 8;
  frame.innerHTML = `<circle r="${f1(R1 + 19)}" class="st"/>${Array.from({ length: ticks }, (_, i) => `<path d="M${at(R1 + 11, (TAU * i) / ticks)}L${at(R1 + 18, (TAU * i) / ticks)}"/>`).join("")}<circle r="${f1(R1 + 10)}" class="gr"/>`;
  hub.innerHTML = `<path class="ro" d="${Array.from({ length: foil }, (_, i) => `${i ? "" : "M" + at(HUB + 1, 0)}A${f1(21 * cs)} ${f1(21 * cs)} 0 0 1 ${at(HUB + 1, (TAU * (i + 1)) / foil)}`).join("")}Z"/><circle r="${f1(HUB)}" class="ce"/><g class="t"></g>`;
  const word = hub.querySelector(".t")!;
  let t0 = 0, lt = -1e9, from = 0, closing = 0, fireAt = 0, errAt = -1e9, half = 0.3, push: Spring[] = [], lit: SVGPathElement[][] = [], marks: Element[] = [], all: SVGGElement[] = [];

  /** The glass of an item: its own colour, the user's highlight colour, or the one for its place. */
  const glass = (it: RingItem) => it.color ?? o.accent ?? glassOf(E.menu, it.node?.id);
  const tint = (base: string, l: number, c: number, turn = 0) => `oklch(from ${base} ${l.toFixed(3)} calc(c * ${(c * vivid).toFixed(3)}) calc(h + ${turn.toFixed(0)}))`;
  const shape = (a: number) => {
    const rs = R1 / (Math.cos(half) + Math.sin(half)), c = f1(rs * Math.sin(half));
    return `M${at(R0, a - half * 0.9)}L${at(rs, a - half)}A${c} ${c} 0 0 1 ${at(rs, a + half)}L${at(R0, a + half * 0.9)}A${f1(R0)} ${f1(R0)} 0 0 0 ${at(R0, a - half * 0.9)}Z`;
  };
  /** The pieces of glass in a pane: [row from the centre, a random number, outline]. */
  const pieces = (i: number, a: number): [number, number, string][] => {
    const rows = [R0 - 6, lerp(R0, R1, 0.28), lerp(R0, R1, 0.58), lerp(R0, R1, 0.83), R1 + 8], cols = half > 0.3 ? 3 : 2, out: [number, number, string][] = [];
    const p = (b: number, c: number) => at(rows[b] + (b > 0 && b < 4 ? (rnd(i * 31 + b * 7 + c) - 0.5) * 20 : 0), a + half * 1.06 * (-1 + (2 * c) / cols) + (c > 0 && c < cols ? (rnd(i * 17 + b * 5 + c * 3) - 0.5) * half * 0.55 : 0));
    for (let b = 0; b < 4; b++) for (let c = 0; c < cols; c++) out.push([b, rnd(i * 7 + b * 3 + c * 11), `M${p(b, c)}L${p(b + 1, c)}L${p(b + 1, c + 1)}L${p(b, c + 1)}Z`]);
    return out;
  };
  const build = () => {
    const n = E.items.length, day = o.text ? inkOn(plain(o.text)) === "#fff" : E.mode === "light"; // dark letters need light glass
    panes.style.setProperty("--ink", o.text ?? (day ? "#17131d" : "#fff"));
    panes.style.setProperty("--halo", day ? "#fff" : "#0b0911");
    half = Math.min(0.5, (Math.PI / n) * 0.93);
    push = E.items.map(() => new Spring(0, 700, 40));
    const r = n > 9 ? 7 : 10;
    const foils = n > 2 ? E.items.map((_, i) => `<circle class="foil" transform="translate(${at(R1 - (n > 9 ? 4 : 6), E.ang(i) + Math.PI / n)})" r="${r}" fill="${tint(o.accent ?? glassOf(E.menu, undefined, i * 5 + 3), day ? 0.7 : 0.38, 0.7)}"/>`).join("") : "";
    panes.innerHTML = foils + E.items.map((it, i) => {
      const a = E.ang(i), d = shape(a), sh = pieces(i, a), g = glass(it), sym = symbol(it, 24 * is, sw, E.images), name = n < 11 && (showsName(it) || !sym), room = Math.min(100, 2 * MID * Math.sin(half) - 10);
      const mark = (halo: boolean) => `<g class="${halo ? "ha" : ""}"><g transform="translate(0 ${name ? f1(-10 * ts) : 0})">${sym ? (halo ? symbol(it, 24 * is, sw + 4, E.images) : sym) : name ? "" : symbol(it, 22 * is, sw, E.images, true)}</g>${name ? `<text text-anchor="middle">${lines([cut(it.label, room, NAME)], sym ? 12 * is + 6 * ts : 5, 15.5 * ts)}</text>` : ""}</g>`;
      return `<g class="w-p"><clipPath id="${id}c${i}"><path d="${d}"/></clipPath><g clip-path="url(#${id}c${i})">`
        + sh.map(([, q, s]) => `<path d="${s}" fill="${tint(g, (day ? 0.6 : 0.27) + q * 0.075, day ? 0.5 : 0.55, q * 22 - 11)}"/>`).join("")
        + `<g class="lit">${sh.map(([, q, s]) => `<path d="${s}" opacity="0" fill="${tint(g, (day ? 0.8 : 0.76) + q * 0.11, 1, q * 26 - 13)}"/>`).join("")}</g>${sh.map(([, , s]) => `<path class="cm" d="${s}"/>`).join("")}</g><path class="ld" d="${d}"/>`
        + `<g class="in" transform="translate(${at(MID, a)})">${mark(true)}${mark(false)}${it.folder && o.folderMarks ? `<g class="tre" transform="translate(0 ${f1(name ? 12 * is + 17 * ts : 9 + 12 * is)})"><circle cy="-2.6" r="2.3"/><circle cx="-2.6" cy="1.6" r="2.3"/><circle cx="2.6" cy="1.6" r="2.3"/></g>` : ""}</g></g>`;
    }).join("");
    all = [...panes.querySelectorAll<SVGGElement>(".w-p")];
    lit = all.map((p) => [...p.querySelectorAll<SVGPathElement>(".lit path")]);
    marks = all.map((p) => p.querySelector(".in")!);
    say();
  };
  const text = (a: string, b: string, cls = "") => {
    const sz = (textW(a, `500 23px ${BIG}`) > 92 * cs ? 19 : 23) * ct, l = wrap(a, 92 * cs, `500 ${sz}px ${BIG}`, 2), y = l.length > 1 ? -8 * ct : ct;
    word.innerHTML = `<text class="w-t ${cls}" style="font-size:${f1(sz)}px" text-anchor="middle">${lines(l, y, sz, 0.92)}</text><text class="w-s" text-anchor="middle">${o.details || cls ? lines(wrap(b, 84 * cs, `500 ${12.5 * ct}px ${FAMILY}`, 2), y + l.length * sz * 0.92 - 2, 12.5 * ct, 1) : ""}</text>`;
  };
  const say = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    if (E.err) text("Broken", E.err, "er");
    else if (it) text(it.label, it.sub);
    else if (E.folder) text(E.folder.label ?? E.folder.id, E.folder.children!.length ? "Click to go back" : "No glass in it yet");
    else word.innerHTML = `<g class="w-s">${iconG("X", 20, 2)}</g>`;
  };

  return {
    inner: R0 - 10, extent: R1 + 24, closeMs: 130, fireMs: 270,
    open(t) { t0 = t; lt = -1e9; from = E.turned; closing = fireAt = 0; errAt = -1e9; build(); },
    highlight(i) { push.forEach((s, k) => s.to(k === i ? 1 : 0)); say(); },
    level(_, a, t) { lt = t; from = a; build(); },
    fire(_, t) { fireAt = t; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      push.forEach((s) => s.step(dt));
      const p = ease.out5(prog(now, t0, 150)), out = closing ? ease.io(prog(now, closing, 120)) : fireAt ? ease.io(prog(now, fireAt, 110, 155)) : 0;
      sc.setAttribute("transform", `scale(${(lerp(0.92, 1, p) + (fireAt && !motion.still ? 0.03 * Math.sin(prog(now, fireAt, 180) * Math.PI) : 0)).toFixed(3)})`);
      sc.setAttribute("opacity", f1(lerp(0.5, 1, p) * (1 - out)));
      // light travels once around a new window; a broken pane flickers
      const since = now - Math.max(t0, lt), run = since < 420 && !motion.still && !E.embed, head = (since / 420) * (TAU + 1.2), flicker = now - errAt < 450 && !motion.still;
      lit.forEach((ps, i) => {
        const s = clamp(push[i].x, 0, 1.1), d = i === E.hl ? (fireAt ? 1 : E.dwell) : 0, q = run ? head - ((E.ang(i) - from + 2 * TAU) % TAU) : 0, pass = q > 0 && q < 1.2 ? Math.sin((q / 1.2) * Math.PI) * 0.55 : 0;
        const on = flicker && i === E.hl && Math.floor((now - errAt) / 60) % 2 ? 0.1 : 1, cols = ps.length / 4;
        ps.forEach((x, k) => x.setAttribute("opacity", clamp(Math.max(s * 0.74 + s * clamp(d * 5 - Math.floor(k / cols), 0, 1) * 0.26, pass) * on, 0, 1).toFixed(2)));
        marks[i].classList.toggle("inv", s > 0.5 && on > 0.5);
      });
      // the light that comes through falls outside the window as well
      let rays = "";
      if (E.hl !== null && push[E.hl]) {
        const a = E.ang(E.hl), s = clamp(push[E.hl].x, 0, 1), w = half * 0.8, far = R1 + 22 + 62 * s * (0.7 + 0.3 * E.dwell), [x0, y0] = pol(R1 + 12, a), [x1, y1] = pol(far, a), col = tint(glass(E.items[E.hl]), 0.8, 1);
        rays = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}"><stop offset="0" stop-color="${col}" stop-opacity="${(0.62 * s * (o.line / 100)).toFixed(2)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient><path fill="url(#${id}g)" d="M${at(R1 + 8, a - w)}L${at(far + 10, a - w * 1.12)}L${at(far + 10, a + w * 1.12)}L${at(R1 + 8, a + w)}Z"/>`;
      }
      beam.innerHTML = rays;
    },
  };
};
