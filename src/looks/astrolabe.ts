/** Astrolabe: a turning cover with one window. It swings to what you point at and shows what is inside before you go there. */
import type { Look } from "./engine";
import { isFolder } from "../lib/menuState";
import { showsName, symbol, toItem, type RingItem } from "./items";
import { clamp, ease, el, esc, f1, iconG, lerp, lines, motion, near, pol, prog, rnd, sector, Spring, TAU, wrap } from "./kit";

let uid = 0;
const at = (r: number, a: number) => pol(r, a).map(f1).join(" ");
/** What an item will open, as a picture for the window. */
function purpose(it: RingItem): string {
  const a = it.node?.action;
  switch (a?.type) {
    case "url": return "Globe";
    case "rdp": return "Monitor";
    case "run": return a.terminal ? "SquareTerminal" : "AppWindow";
    case "keys": return a.keys;
    case "paste": return "Pastes";
    case "several": return `${a.steps.length} things`;
    case "settings": return "Settings";
    case "close-stuck": return "Asks first";
    case "open": return /^shell:|\.(exe|lnk|appref-ms)$/i.test(a.path) ? "AppWindow" : /\.[a-z0-9]{1,5}$/i.test(a.path) ? "FileText" : "FolderOpen";
    default: return it.icon && it.kind !== "node" ? it.icon : "CircleDashed";
  }
}

export const astrolabe: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, wide = o.ringWidth / 100, is = o.iconSize / 100, ts = o.textSize / 100, ct = o.centreText / 100, sw = 1.6 * (o.iconStroke / 100);
  const R0 = 50 * cs, RW = R0 + 47, R1 = RW + 95 * wide, MID = RW + 41 * wide, FAMILY = E.family("Marcellus,Georgia,serif"), NAME = `${o.weight} ${13.5 * ts}px ${FAMILY}`, id = `astro${uid++}`;
  const ang = new Spring(0, 300, 23), lift = new Spring(0, 900, 50);
  const sc = el("g", {}, E.g), plate = el("g", { class: "s-b" }, sc);
  plate.innerHTML = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="m0"/><stop offset=".45" class="m1"/><stop offset=".55" class="m2"/><stop offset="1" class="m0"/></linearGradient><circle r="${f1(R1)}" fill="url(#${id})" class="br"/><circle r="${f1(R1 - 13)}" class="fc"/>${o.ticks ? Array.from({ length: 72 }, (_, i) => `<path class="tk" d="M${at(R1 - 10, (TAU * i) / 72)}L${at(R1 - (i % 6 ? 5 : 2), (TAU * i) / 72)}"/>`).join("") : ""}<circle r="${f1(R1 - 17)}" class="ln"/><circle r="${f1(RW + 4)}" class="ln"/>`;
  const names = el("g", {}, sc);
  el("circle", { r: RW, class: "s-u" }, sc);
  const under = el("g", { class: "s-un" }, sc), cover = el("g", { class: "s-c" }, sc);
  cover.innerHTML = `<path class="cv" fill-rule="evenodd"/><path class="wr"/><g class="sg"></g><circle r="${f1(RW - 3)}" class="rl"/><path d="M-7 ${f1(-RW + 1)}L0 ${f1(-RW - 11)}L7 ${f1(-RW + 1)}Z" fill="url(#${id})"/>`;
  const moon = el("g", { class: "s-m" }, sc), hub = el("g", { class: "s-h" }, sc);
  moon.innerHTML = `<circle r="11" class="bk"/><path class="lt"/><circle r="11" class="ol"/>`;
  hub.innerHTML = `<circle r="${f1(R0)}" fill="url(#${id})"/><circle r="${f1(R0 - 4)}" class="hf"/><g class="t"></g>`;
  const lid = cover.querySelector(".cv")!, rim = cover.querySelector(".wr")!, stars = cover.querySelector(".sg")!, lit = moon.querySelector(".lt")!, word = hub.querySelector(".t")!;
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, labels: Element[] = [], open = -1;

  const build = () => {
    const n = E.items.length, half = Math.min(0.62, Math.PI / n), r = (R0 + RW) / 2;
    names.innerHTML = E.items.map((it, i) => {
      const a = E.ang(i), sym = symbol(it, 22 * is, sw, E.images), name = n < 11 && (showsName(it) || !sym), e = a + Math.PI / n;
      const ls = name ? wrap(it.label, Math.min(lerp(92, 70 * wide, Math.abs(Math.sin(a))), 2 * MID * Math.sin(half) - 6), NAME, 2) : [];
      return `${n > 1 ? `<path class="di" d="M${at(RW + 6, e)}L${at(R1 - 16, e)}"/>` : ""}<g class="s-n"${it.color ? ` style="--own:${esc(it.color)}"` : ""} transform="translate(${at(MID, a)})"><g transform="translate(0 ${name ? f1(-9 * ts) : 0})">${sym || (name ? "" : symbol(it, 20 * is, sw, E.images, true))}</g><text text-anchor="middle">${lines(ls, sym ? 11 * is + 7 * ts : (4 - (ls.length - 1) * 7) * ts, 13.5 * ts, 1)}</text></g>`;
    }).join("");
    labels = [...names.querySelectorAll(".s-n")];
    // the lower disc: for every item, what you will find there
    under.innerHTML = E.items.map((it, i) => {
      const a = E.ang(i), inside = it.node && isFolder(it.node) ? it.node.children! : [];
      if (!inside.length) return `<g transform="translate(${at(r, a)})">${iconG(it.folder ? "CircleDashed" : purpose(it), 24, 1.5)}</g>`;
      const m = Math.min(half > 0.3 ? 4 : 3, inside.length), st = Math.min(0.27 / cs, (half * 1.7) / m);
      return inside.slice(0, m).map((k, j) => `<g transform="translate(${at(r + (m > 2 ? (j % 2 ? 6 : -6) : 0), a + (j - (m - 1) / 2) * st)})">${symbol({ ...toItem(k), display: k.image ? "image" : "icon" }, 15, 1.8, E.images, true)}</g>`).join("");
    }).join("");
    const q = Math.min(half * 0.94, 0.55);
    if (q !== open) {
      open = q;
      const win = sector(R0 + 6, RW - 6, -q, q, 7), c = f1(RW);
      lid.setAttribute("d", `M0 ${f1(-RW)}A${c} ${c} 0 1 1 0 ${c}A${c} ${c} 0 1 1 0 ${f1(-RW)}Z${win}`);
      rim.setAttribute("d", win);
      stars.innerHTML = Array.from({ length: 24 }, (_, j) => { const [x, y] = pol(R0 + 9 + 30 * rnd(j * 3 + 1), q + 0.2 + ((TAU - 2 * q - 0.4) * j) / 23), p = (dx: number, dy: number) => `${f1(x + dx)} ${f1(y + dy)}`; return j % 6 === 2 ? `<path d="M${p(0, -5)}L${p(1.2, -1.2)}L${p(5, 0)}L${p(1.2, 1.2)}L${p(0, 5)}L${p(-1.2, 1.2)}L${p(-5, 0)}L${p(-1.2, -1.2)}Z"/>` : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.8 + 1.5 * rnd(j + 7))}"/>`; }).join("");
    }
    mark(); say();
  };
  const mark = () => labels.forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const text = (a: string, b: string, cls = "") => {
    const l = wrap(a, 86 * cs, `400 ${16 * ct}px ${FAMILY}`, 2), y = (cls ? -12 : l.length > 1 ? -8 : -1) * ct;
    word.innerHTML = `<text class="s-t ${cls}" text-anchor="middle">${lines(l, y, 16 * ct, 1.05)}</text><text class="s-s" text-anchor="middle">${o.details || cls ? lines(wrap(b, 80 * cs, `400 ${12 * ct}px ${FAMILY}`, cls ? 3 : 2), y + (l.length * 17 - 1) * ct, 12 * ct, 1.05) : ""}</text>`;
  };
  const say = () => {
    const it = E.hl === null ? undefined : E.items[E.hl];
    if (E.err) text("Eclipsed", E.err, "er");
    else if (it) text(it.label, it.sub);
    else if (E.folder) text(E.folder.label ?? E.folder.id, E.folder.children!.length ? "Click to go back" : "Empty sky");
    else word.innerHTML = `<g class="s-s">${iconG("X", 20, 1.7)}</g>`;
  };
  /** The lit part of the moon, from new (0) to full (1). */
  const phase = (k: number, r: number) => { const x = r * Math.cos(k * Math.PI); return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${f1(Math.abs(x))} ${r} 0 0 ${x > 0 ? 0 : 1} 0 ${-r}Z`; };

  return {
    inner: R0 - 4, extent: R1 + 6, closeMs: 120, fireMs: 280,
    open(t) {
      t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9;
      const rest = E.ang(0);
      if (motion.still || E.embed || E.now() - t > 1000) { if (E.hl === null) ang.snap(rest); } else { ang.snap(rest - 0.9); ang.to(rest); }
      lift.snap(0);
      build();
    },
    highlight(i, prev) { if (i !== null) { ang.to(near(E.ang(i), ang.t)); if (E.embed && prev === null) ang.snap(ang.t); lift.to(1); } else lift.to(0); mark(); say(); },
    level(dir, _, t) { lt = t; build(); ang.to(near(E.ang(0), ang.t)); if (!motion.still) ang.v += dir === "out" ? -9 : 9; lift.snap(0); },
    fire(_, t) { fireAt = t; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(); },
    frame(now, dt) {
      ang.step(dt); lift.step(dt);
      const p = ease.out5(prog(now, t0, 150)), out = closing ? ease.io(prog(now, closing, 110)) : fireAt ? ease.io(prog(now, fireAt, 100, 175)) : 0, l = ease.out(prog(now, lt, 180));
      sc.setAttribute("transform", `scale(${(lerp(0.93, 1, p) * (1 - 0.04 * out)).toFixed(3)})`);
      sc.setAttribute("opacity", f1(lerp(0.5, 1, p) * (1 - out)));
      const tremble = now - errAt < 380 && !motion.still ? 0.07 * Math.sin((now - errAt) / 26) * (1 - (now - errAt) / 380) : 0;
      cover.setAttribute("transform", `rotate(${f1(((ang.x + tremble) * 360) / TAU)})`);
      names.style.opacity = under.style.opacity = f1(l);
      names.setAttribute("transform", `rotate(${l < 1 ? f1((1 - l) * -14) : 0})`);
      // the moon waxes while you rest; the full moon opens it
      const k = E.hl === null ? 0 : fireAt ? 1 : E.dwell, s = clamp(lift.x, 0, 1.1) * (1 + (fireAt && !motion.still ? 0.7 * Math.sin(prog(now, fireAt, 170) * Math.PI) : 0));
      moon.setAttribute("transform", `translate(${at(R1 - 7, ang.x)}) scale(${s.toFixed(3)})`);
      lit.setAttribute("d", phase(k, 11));
    },
  };
};
