/** Quiet: one calm Windows 11 surface; a single highlight slides between the items. */
import type { Look } from "./engine";
import { showsName, symbol } from "./items";
import { arc, clamp, cut, ease, el, esc, f1, iconG, lerp, lines, near, pol, prog, sector, Spring, TAU, motion, wrap } from "./kit";


export const quiet: Look = (E) => {
  const { c } = E, size = c.centreSize / 100, wide = c.ringWidth / 100, is = c.iconSize / 100, ts = c.textSize / 100, ct = c.centreText / 100, sw = 1.5 * (c.iconStroke / 100);
  const R0 = 58 * size, R1 = R0 + 108 * wide, M = Math.max(1, c.gap / 2), FONT = E.family("'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"), NAME = `${c.weight} ${12 * ts}px ${FONT}`;
  const ha = new Spring(0, 1500, 66), hw = new Spring(0.4, 1500, 66), ho = new Spring(0, 1800, 85), bw = new Spring(0, 900, 48);
  const sc = el("g", {}, E.g);
  el("g", { class: "q-disc" }, sc).innerHTML = `<path class="q-face" fill-rule="evenodd" d="M${R1} 0A${R1} ${R1} 0 1 1 ${-R1} 0A${R1} ${R1} 0 1 1 ${R1} 0Z"/><circle class="q-in" r="${R0 - 1}"/>`;
  const hi = el("path", { class: "q-hi" }, sc), bar = el("path", { class: "q-bar" }, sc);
  const old = el("g", { class: "q-ring" }, sc), ring = el("g", { class: "q-ring" }, sc), mid = el("g", {}, sc);
  let t0 = 0, lt = -1e9, cd: [number, number] = [0, 0], closing = 0, fireAt = 0;

  const items = () => {
    const n = E.items.length, r = R0 + (n > 9 ? 60 : 55) * wide, room = Math.min(98 * Math.max(1, wide), (TAU * r) / n - 8);
    return E.items.map((it, i) => {
      const a = E.ang(i), [x, y] = pol(r, a);
      const most = Math.abs(Math.sin(a)) > 0.7 ? Math.max(room, 82 * wide) : room; // names at the sides have space next to them
      const sym = symbol(it, 22 * is, sw, E.images), name = room > 44 && (showsName(it) || !sym);
      const ls = name ? (sym ? [cut(it.label, most, NAME)] : wrap(it.label, most, NAME, 2)) : [];
      const ch = it.folder && c.folderMarks ? pol(R1 - 13, a) : null;
      return `<g class="q-it"><g transform="translate(${f1(x)} ${f1(y - (name ? 9 * ts : 0))})">${sym || (name ? "" : symbol(it, 20 * is, sw, E.images, true))}</g>`
        + `<text transform="translate(${f1(x)} ${f1(y)})" text-anchor="middle">${lines(ls, sym ? 11 * is + 7 * ts : (4 - (ls.length - 1) * 7) * ts, 12 * ts)}</text>`
        + (ch ? `<path class="q-ch" transform="translate(${f1(ch[0])} ${f1(ch[1])}) rotate(${f1((a * 360) / TAU)})" d="M-4 2L0 -2.5L4 2Z"/>` : "") + "</g>";
    }).join("");
  };
  const text = (title: string[], y: number, sub: string, cls = "") =>
    `<text class="q-t ${cls}" text-anchor="middle">${lines(title, y * ct, 14 * ct)}</text><text class="q-s" text-anchor="middle">${c.details ? lines(wrap(sub, 90 * size, `${11 * ct}px ${FONT}`, 2), (y + title.length * 17) * ct, 11 * ct) : ""}</text>`;
  const centre = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    if (E.err) mid.innerHTML = text(["Didn’t open"], -4, E.err, "q-er");
    else if (it) { const ls = wrap(it.label, 92 * size, `600 ${14 * ct}px ${FONT}`, 2); mid.innerHTML = text(ls, ls.length > 1 ? -9 : -1, it.sub); }
    else if (E.folder) mid.innerHTML = `<g transform="translate(0 -14)" class="q-x">${iconG("ArrowLeft", 18, 1.5)}</g><text class="q-t" text-anchor="middle" y="13">${esc(cut(E.folder.label ?? E.folder.id, 92 * size, `600 ${14 * ct}px ${FONT}`))}</text>`;
    else mid.innerHTML = `<g class="q-x">${iconG("X", 18, 1.5)}</g>`;
  };
  const mark = () => [...ring.children].forEach((x, i) => x.classList.toggle("on", i === E.hl));
  const rebuild = () => { ring.innerHTML = items(); mark(); centre(); };
  const rest = () => { ho.snap(0); hw.snap(TAU / E.items.length); rebuild(); };

  return {
    inner: R0, extent: R1 + 4, closeMs: 90, fireMs: 170,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; old.innerHTML = ""; bar.classList.remove("er"); rest(); },
    highlight(i, prev) {
      if (i !== null) {
        const a = E.ang(i);
        if (prev === null && ho.x < 0.15) { ha.snap(a); bw.snap(0.3); } else ha.to(near(a, ha.t));
        ho.to(1); bw.to(1);
        bar.style.stroke = E.items[i].color ?? "";
      } else ho.to(0);
      bar.classList.remove("er");
      mark(); centre();
    },
    level(dir, a, t) { old.innerHTML = ring.innerHTML; cd = E.behavior.moveRing ? pol(dir === "out" ? 26 : -26, a) : [0, 0]; lt = t; rest(); },
    error() { ho.to(1); centre(); bar.classList.add("er"); },
    fire(_, t) { fireAt = t; },
    close(t) { closing = t; },
    frame(now, dt) {
      for (const s of [ha, hw, ho, bw]) s.step(dt);
      const p = ease.out5(prog(now, t0, 150)), out = closing ? prog(now, closing, 83) : fireAt ? prog(now, fireAt, 90, 80) : 0;
      sc.setAttribute("transform", `scale(${f1(lerp(0.94, 1, p) - out * 0.02)})`);
      sc.setAttribute("opacity", f1(lerp(0.4, 1, p) * (1 - out)));
      // the old items leave and the new ones come in; from the chosen side when the ring moves too
      const l = ease.out5(prog(now, lt, 190)), lo = 1 - prog(now, lt, 70);
      ring.setAttribute("transform", `translate(${f1(-cd[0] * (1 - l))} ${f1(-cd[1] * (1 - l))})`);
      ring.setAttribute("opacity", f1(l));
      old.setAttribute("transform", `translate(${f1(cd[0] * (1 - lo))} ${f1(cd[1] * (1 - lo))})`);
      old.setAttribute("opacity", f1(lo * 0.8));
      if (!lo && old.firstChild) old.innerHTML = "";
      const w = hw.x / 2, a = ha.x, press = fireAt && !motion.still ? Math.sin(prog(now, fireAt, 90) * Math.PI) * 3 : 0;
      hi.setAttribute("d", sector(R0 + M + press, R1 - M - press, a - w, a + w, c.corner, M * 2));
      hi.setAttribute("opacity", f1(ho.x));
      // the accent bar at the inner edge stretches along the item while you rest
      const full = Math.max(0.05, w - 9 / R0), short = Math.min(full, 9 / R0);
      const half = lerp(short, full, fireAt ? 1 : ease.io(E.dwell)) * clamp(bw.x, 0.2, 1.2);
      bar.setAttribute("d", arc(R0 + M + 3, a - half, a + half));
      bar.setAttribute("opacity", f1(ho.x));
    },
  };
};
