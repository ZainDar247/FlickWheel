/** Detent: a machined selector. The needle snaps between positions, keys sink and light up. */
import type { Look } from "./engine";
import { showsName, symbol } from "./items";
import { angOf, clamp, cut, ease, el, esc, f1, iconG, lerp, lines, near, pol, prog, Spring, TAU, motion, wrap } from "./kit";

const LAMPS = 48;
const deg = (a: number) => f1((a * 360) / TAU);

export const detent: Look = (E) => {
  const { c } = E, size = c.centreSize / 100, wide = c.ringWidth / 100, is = c.iconSize / 100, ts = c.textSize / 100, ct = c.centreText / 100, sw = 1.75 * (c.iconStroke / 100);
  const RC = 70 * size, RP = RC + 130 * wide, RK = RC + 60 * wide, FONT = E.family("'Barlow Semi',Bahnschrift,'Segoe UI',sans-serif");
  const na = new Spring(0, 1500, 44), press = new Spring(0, 1800, 50), spin = new Spring(0, 420, 32);
  const sc = el("g", {}, E.g);
  el("g", { class: "d-plate" }, sc).innerHTML = `<circle r="${RP}" class="d-body"/><circle r="${RP - 1}" class="d-lip"/><circle r="${RP - 18}" class="d-floor"/>`;
  const lamps = el("g", { class: "d-leds" }, sc), ticks = el("g", { class: "d-ticks" }, sc), oldk = el("g", {}, sc), keys = el("g", {}, sc), collar = el("g", {}, sc);
  if (c.lamps) lamps.innerHTML = Array.from({ length: LAMPS }, (_, k) => { const [x, y] = pol(RP - 9, (TAU * k) / LAMPS); return `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.7"/>`; }).join("");
  collar.innerHTML = `<circle r="${RC}" class="d-cshadow" cy="3"/><circle r="${RC}" class="d-collar"/>`
    + Array.from({ length: 60 }, (_, k) => { const [a, b] = pol(RC - 1, (TAU * k) / 60), [c, d] = pol(RC - 6, (TAU * k) / 60); return `<line class="d-grip" x1="${f1(a)}" y1="${f1(b)}" x2="${f1(c)}" y2="${f1(d)}"/>`; }).join("")
    + `<path class="d-need" d="M-5.5 ${-(RC - 11)}L0 ${-(RC + 1)}L5.5 ${-(RC - 11)}Z"/>`;
  const face = el("g", {}, sc);
  face.innerHTML = `<circle r="${RC - 13}" class="d-face"/>`;
  const cap = el("g", {}, face);
  let t0 = 0, lt = 0, oldSpin = 0, closing = 0, fireAt = 0, errAt = -1e9, push: Spring[] = [], caps: Element[] = [];

  const keyset = () => {
    const n = E.items.length, named = n < 10, r = Math.max(9, Math.min(26 * is, (TAU * (RK - 8)) / n / 2 - 5, (RP - RC - 31) / 2 - 4, named && E.items.some(showsName) ? RK - RC - 17 - 12 * ts : 99));
    push = E.items.map(() => new Spring(0, 1400, 48));
    return E.items.map((it) =>
      `<g class="d-key"${it.color ? ` style="--or:${esc(it.color)}"` : ""}><circle class="d-well" r="${f1(r + 2.5)}"/><g class="d-cap"><circle class="d-skirt" r="${f1(r)}" cy="2.5"/><circle class="d-top" r="${f1(r)}"/>${it.folder && c.folderMarks ? `<circle class="d-fold" r="${f1(r - 3.5)}"/>` : ""}${symbol(it, r > 23 ? r * 0.846 : Math.min(19, r * 1.05), sw, E.images, true)}</g>`
      + (named && (showsName(it) || (!it.icon && it.display !== "image")) ? `<text class="d-lb" text-anchor="middle" y="${f1(r + 4 + 12 * ts)}">${esc(cut(it.label, Math.min(90 * Math.max(1, wide), (TAU * (RK + 20)) / n - 6), `${c.weight} ${13 * ts}px ${FONT}`))}</text>` : "") + "</g>").join("");
  };
  const legend = () => {
    const it = E.hl === null ? undefined : E.items[E.hl], T = (s: string, w: number, sz: number) => wrap(s, w * size, `600 ${sz * ct}px ${FONT}`, 2);
    if (E.err) cap.innerHTML = `<text class="d-t er" text-anchor="middle">${lines(["Didn’t open"], -5 * ct, 17 * ct)}</text><text class="d-s" text-anchor="middle">${lines(T(E.err, 84, 12.5), 12 * ct, 12.5 * ct)}</text>`;
    else if (it) { const ls = T(it.label, 88, 19), y = ls.length > 1 ? -9 : 0; cap.innerHTML = `<text class="d-t" text-anchor="middle">${lines(ls, y * ct, 19 * ct, 1)}</text><text class="d-s" text-anchor="middle">${c.details ? lines(T(it.sub, 86, 12.5), (y + ls.length * 19 - 2) * ct, 12.5 * ct) : ""}</text>`; }
    else if (E.folder) cap.innerHTML = `<g class="d-s" transform="translate(0 -17)">${iconG("ArrowLeft", 18, 2)}</g><text class="d-t" text-anchor="middle" y="10">${esc(cut(E.folder.label ?? E.folder.id, 88 * size, `600 ${19 * ct}px ${FONT}`))}</text>`;
    else cap.innerHTML = `<g class="d-s">${iconG("X", 20, 2)}</g>`;
  };
  const light = () => [...keys.children].forEach((k, i) => { k.classList.toggle("on", i === E.hl); k.classList.toggle("er", !!E.err && i === E.hl); });
  const build = () => {
    keys.innerHTML = keyset();
    caps = [...keys.querySelectorAll(".d-cap")];
    const n = E.items.length, m = Math.max(3, Math.round(48 / n));
    if (c.ticks) ticks.innerHTML = Array.from({ length: n * m }, (_, k) => { const a = (TAU * k) / (n * m) + E.turned, big = k % m === 0, [x0, y0] = pol(RC + 5, a), [x1, y1] = pol(RC + (big ? 13 : 9), a); return `<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}" class="${big ? "b" : ""}"/>`; }).join("");
    light(); legend();
  };

  return {
    inner: 54 * size, extent: RP + 6, closeMs: 110, fireMs: 230,
    open(t) { t0 = t; lt = t - 1e4; closing = fireAt = 0; errAt = -1e9; spin.snap(0); oldk.innerHTML = ""; na.snap(motion.still ? 0 : -0.5).to(0); build(); },
    highlight(i) { if (i !== null) na.to(near(E.ang(i), na.t)); light(); legend(); },
    level(dir, _, t) { oldk.innerHTML = keys.innerHTML; lt = t; oldSpin = dir === "out" ? 1 : -1; spin.snap(motion.still ? 0 : -oldSpin * 0.55).to(0); na.to(near(0, na.t)); press.v = 26; build(); },
    fire(_, t) { fireAt = t; },
    error() { errAt = E.now(); light(); legend(); },
    close(t) { closing = t; },
    frame(now, dt) {
      const n = E.items.length;
      // the needle leans a little towards the real pointer before it lets go of a position
      let give = 0;
      if (E.hl !== null && E.source === "pointer" && !E.embed && !motion.still) give = near(angOf(E.dx, E.dy) - E.ang(E.hl), 0) * 0.22;
      const aim = na.t;
      na.t = aim + give; na.step(dt); na.t = aim;
      press.step(dt); spin.step(dt);
      const shake = now - errAt < 320 && !motion.still ? ((Math.sin((now - errAt) / 24) * 4) / 60) * (1 - (now - errAt) / 320) : 0;
      const p = ease.out5(prog(now, t0, 160)), out = closing ? prog(now, closing, 100) : fireAt ? prog(now, fireAt, 90, 130) : 0;
      sc.setAttribute("transform", `scale(${(lerp(0.93, 1, p) - 0.03 * out).toFixed(3)})`);
      sc.setAttribute("opacity", f1(lerp(0.45, 1, p) * (1 - out)));
      collar.setAttribute("transform", `rotate(${deg(na.x + shake)})`);
      const fp = fireAt ? clamp((now - fireAt) / 130, 0, 1) : 1, down = fp < 1 ? Math.sin(fp * Math.PI) : 0;
      face.setAttribute("transform", `scale(${(1 - 0.05 * down - press.x * 0.05).toFixed(3)})`);
      // a new level turns into place like the next position of a dial
      const l = prog(now, lt, 150);
      keys.setAttribute("transform", `rotate(${deg(spin.x)})`);
      keys.setAttribute("opacity", f1(lerp(0.25, 1, l)));
      [...keys.children].forEach((k, i) => { const [x, y] = pol(RK, E.ang(i)); k.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) rotate(${deg(-spin.x)})`); });
      if (l < 1) { oldk.setAttribute("opacity", f1(Math.max(0, 1 - l * 1.8))); oldk.setAttribute("transform", `rotate(${f1(oldSpin * 30 * l)})`); } else if (oldk.firstChild) oldk.innerHTML = "";
      caps.forEach((k, i) => { const s = push[i]; s.to(i === E.hl ? (fp < 1 ? 1.7 : 1) : 0).step(dt); k.setAttribute("transform", `translate(0 ${f1(s.x * 2)})`); });
      // lamps run outwards from the chosen key: when both arms meet its edges, it goes
      const at = E.hl === null ? null : E.ang(E.hl), reach = 0.02 + (TAU / n / 2) * 0.96 * Math.max(0.16, fireAt ? 1 : E.dwell);
      for (let k = 0; k < lamps.children.length; k++) lamps.children[k].setAttribute("class", at !== null && Math.abs(near((TAU * k) / LAMPS - at, 0)) < reach ? (E.err ? "er" : "on") : "");
    },
  };
};
