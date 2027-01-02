/**
 * Fan: paint cards. A folder doesn't replace the ring, it opens outside it: outwards is deeper, inwards is back.
 * Up to three levels fit next to each other; the outer ones take the room that is left around the main ring. Choosing a
 * folder on the outermost one makes it the new middle.
 */
import { isFolder } from "../lib/menuState";
import type { NodeT } from "../lib/types";
import { CAPACITY, type Drawing, type Look } from "./engine";
import { ADD, more, showsName, symbol, type RingItem } from "./items";
import { angOf, arc, clamp, ease, el, esc, f1, iconG, lerp, lines, near, pol, prog, sector, Spring, TAU, motion, wrap } from "./kit";
import { inkOn, plain } from "./palette";

const OUTER = [64, 60], NARROWEST = 50, GAP = 5;
/** The rings, each from its inner to its outer radius: as many of the `levels` as there is `room` for, but always one for folders. */
export function bandsFor(levels: number, room: number, main: [number, number] = [47, 165]): [number, number][] {
  const out = [main], left = room - main[1];
  const n = Math.min(OUTER.length, levels - 1, Math.max(1, Math.floor(left / (NARROWEST + GAP))));
  const ideal = OUTER.slice(0, n).reduce((a, b) => a + b, 0), fit = Math.min(1, (left - n * GAP) / ideal);
  for (let d = 0, r = main[1]; d < n; d++) { const r0 = r + GAP; r = r0 + Math.max(NARROWEST, OUTER[d] * fit); out.push([r0, r]); }
  return out;
}
const OUTER_CAPACITY = 14;
const HUE = [78, 28, 255, 150, 330, 195, 55, 290, 120, 10, 225, 100], CHROMA = [0.13, 0.13, 0.11, 0.1, 0.1, 0.085, 0.13, 0.1, 0.12, 0.12, 0.09, 0.11];

/** Fill of a card: `place` is its position on the main ring, `step` how far down in the folder it is. */
export function cardFill(place: number, step: number, on: boolean, dark: boolean, vivid = 1): string {
  const j = Math.max(0, place) % HUE.length, h = HUE[j], c = CHROMA[j] * vivid;
  return dark ? `oklch(${on ? 0.53 : 0.345 + step * 0.03} ${on ? c * 1.15 : c * 0.62} ${h})` : `oklch(${on ? 0.74 : 0.86 + step * 0.018} ${on ? c * 1.25 : c * (1 - step * 0.13)} ${h})`;
}

const low0 = (w: number) => w < 75;

interface Level { items: RingItem[]; a0: number; step: number; d: number; key: string }
interface Card { g: SVGGElement; shadow: Element; face: SVGElement; folder: Element | null; rest: Element; inner: Element; on?: boolean }
interface Fan extends Level { open: Spring; pull: Spring[]; g: SVGGElement; cards: Card[]; gone: boolean }

const depthOf = (l: NodeT[]): number => l.reduce((m, n) => Math.max(m, isFolder(n) && n.children!.length ? 1 + depthOf(n.children!) : isFolder(n) ? 2 : 1), 1);

export const fan: Look = (E) => {
  const { c: o } = E, is = o.iconSize / 100, ts = o.textSize / 100, ct = o.centreText / 100, sw = 1.8 * (o.iconStroke / 100), FAMILY = E.family("Bricolage,'Segoe UI',sans-serif");
  const HUB = 42 * (o.centreSize / 100), MAIN: [number, number] = [HUB + 5, HUB + 5 + 118 * (o.ringWidth / 100)], font = (s: number, w = 600) => `${w} ${s}px ${FAMILY}`;
  const sc = el("g", {}, E.g), rings = el("g", {}, sc), hub = el("g", { class: "v-hub" }, sc);
  hub.innerHTML = `<circle r="${HUB - 1}"/><g class="t"></g>`;
  const label = hub.querySelector(".t")!;
  let base: NodeT[] = []; // folders we went through to get to the middle ring
  let open: number[] = []; // the open folder on each ring, from the inside out
  let tip: number | null = null; // the card the pointer is on, on the ring after those
  let pages = new Map<string, number>();
  let fans: Fan[] = [], bands = bandsFor(1, 0, MAIN), t0 = 0, closing = 0, fireAt = 0, errAt = -1e9;

  /** One ring of cards: a page of the folder's contents. */
  const cardsOf = (folder: NodeT | undefined, d: number): RingItem[] => {
    const all = folder ? folder.children! : E.menu, cap = d ? OUTER_CAPACITY : CAPACITY;
    if (!all.length) return [ADD];
    if (all.length <= cap) return all.map(E.item);
    const size = cap - 1, n = Math.ceil(all.length / size), p = (pages.get(folder?.id ?? "") ?? 0) % n;
    return [...all.slice(p * size, (p + 1) * size).map(E.item), more(p, n)];
  };
  /** The rings that are visible now. */
  const plan = (): Level[] => {
    const root = cardsOf(base[base.length - 1], 0), n = root.length;
    const out: Level[] = [{ items: root, a0: E.turned - Math.PI / n, step: TAU / n, d: 0, key: "0" }];
    const sel = tip === null ? open : [...open, tip];
    for (let d = 1; d < bands.length; d++) {
      const before = out[d - 1], i = sel[d - 1], it = i === undefined ? undefined : before.items[i];
      if (!it?.folder) break;
      const items = cardsOf(it.node, d), step = Math.min(d === 1 ? 0.46 : 0.37, (TAU * 0.96) / items.length);
      out.push({ items, step, a0: before.a0 + before.step * (i + 0.5) - (step * items.length) / 2, d, key: `${d}:${it.node!.id}:${pages.get(it.node!.id) ?? 0}` });
    }
    return out;
  };

  const sync = () => {
    const p = plan();
    open = open.slice(0, p.length - 1);
    const here = p[open.length];
    E.items = here.items;
    E.path = [...base, ...open.map((s, d) => p[d].items[s].node!)];
    E.pages = 1;
    for (const lv of p) {
      let f = fans.find((x) => x.key === lv.key);
      if (!f) { f = { ...lv, open: new Spring(lv.d ? 0 : 1, 620, 40), pull: lv.items.map(() => new Spring(0, 1200, 46)), g: el("g", {}, rings), cards: [], gone: false }; fans.push(f); draw(f); }
      Object.assign(f, { a0: lv.a0, gone: false });
      f.open.k = 620; f.open.c = 40;
      f.open.to(1);
    }
    for (const f of fans) if (!p.some((lv) => lv.key === f.key)) { f.gone = true; f.open.k = 1500; f.open.c = 80; f.open.to(0); }
    face();
  };

  /** Fill and text colour of a card. Everything in a folder has the folder's colour, a little paler. */
  const colours = (f: Fan, i: number, on: boolean): [string, string] => {
    const first = base[0] ?? (f.d ? (fans.find((x) => x.d === 0 && !x.gone)?.items[open[0] ?? tip ?? 0]?.node) : f.items[i].node);
    const custom = f.items[i].color ?? (f.d && first?.color && CSS.supports("color", first.color) ? first.color : undefined);
    if (!custom && (o.ring || (on && o.accent))) { const fill = on ? o.accent ?? `color-mix(in oklab, ${o.ring}, ${inkOn(plain(o.ring!))} 20%)` : o.ring!; return [fill, o.text && !(on && o.accent) ? o.text : inkOn(plain(on ? o.accent ?? o.ring! : o.ring!))]; }
    if (custom) return [on ? `color-mix(in oklab, ${custom}, ${E.mode === "dark" ? "#fff" : "#000"} 12%)` : custom, inkOn(plain(custom))];
    return [cardFill(first ? E.menu.findIndex((n) => n.id === first.id) : 9, f.d ? 1 + i * Math.min(1, 5 / f.items.length) : 0, on, E.mode === "dark", o.vivid / 100), o.text ?? ""];
  };
  const draw = (f: Fan) => {
    const [r0, r1] = bands[f.d], w = (f.step * (r0 + r1)) / 2 - 5, size = (f.d === 2 ? 12.5 : f.d ? 13.5 : 14.5) * ts, big = low0(r1 - r0) ? 19 * Math.min(is, 1.25) : 25 * is, low = low0(r1 - r0);
    f.g.innerHTML = f.items.map((it) => {
      const sym = symbol(it, big, sw, E.images), name = w > 48 && (showsName(it) || !sym);
      const ls = name ? wrap(it.label, Math.min(w, f.d ? 92 : 108), font(size, o.weight), low && r1 - r0 < 58 && sym ? 1 : 2) : [], y = sym && ls.length ? -(ls.length * size * 1.1) / 2 - 3 : 0;
      return `<g class="v-card"><path class="sh"/><path class="p"/>${it.folder && o.folderMarks ? '<path class="st"/>' : ""}<path class="dw"/><g class="in"><g transform="translate(0 ${f1(y)})">${sym || (name ? "" : symbol(it, 18 * is, sw, E.images, true))}</g>`
        + `<text text-anchor="middle" style="font-size:${size}px">${lines(ls, sym ? y + big / 2 + (low ? 1 : 3) + size * 0.99 : 5 - (ls.length - 1) * 7, size, 1.08)}</text></g></g>`;
    }).join("");
    const q = (g: Element, c: string) => g.querySelector(`:scope > .${c}`)!;
    f.cards = [...f.g.children].map((g) => ({ g: g as SVGGElement, shadow: q(g, "sh"), face: q(g, "p") as SVGElement, folder: g.querySelector(":scope > .st"), rest: q(g, "dw"), inner: q(g, "in") }));
  };

  const face = () => {
    const it = tip === null ? undefined : E.items[tip], T = (s: string) => wrap(s, 72 * (o.centreSize / 100), font(14 * ct), 2), name = (s: string) => { const ls = T(s); return `<text text-anchor="middle">${lines(ls, (5 - (ls.length - 1) * 8) * ct, 14 * ct)}</text>`; };
    label.innerHTML = E.err ? `<text class="er" text-anchor="middle">${lines(T("Didn’t open"), -2, 14 * ct)}</text>` : it ? name(it.label)
      : base.length ? `<g transform="translate(0 -12)">${iconG("ArrowLeft", 18, 2)}</g><text text-anchor="middle" y="14">${esc(T(base[base.length - 1].label ?? base[base.length - 1].id)[0])}</text>` : iconG("X", 19, 2);
  };
  const reset = (t: number) => {
    t0 = t; closing = fireAt = 0; errAt = -1e9;
    rings.innerHTML = ""; fans = [];
    sync();
  };
  /** Turn to the page that holds the item at this position; returns its place on that page. */
  const turnTo = (folder: NodeT | undefined, i: number, d: number) => {
    const n = (folder ? folder.children! : E.menu).length, cap = d ? OUTER_CAPACITY : CAPACITY;
    if (n <= cap) return i;
    pages.set(folder?.id ?? "", Math.floor(i / (cap - 1)));
    return i % (cap - 1);
  };
  const within = (lv: Level, a: number, slack: number) => {
    const half = (lv.step * lv.items.length) / 2, m = lv.a0 + half, x = near(a, m), i = Math.floor((x - lv.a0) / lv.step);
    return i >= 0 && i < lv.items.length ? i : Math.abs(x - m) < half + slack ? clamp(i, 0, lv.items.length - 1) : null;
  };

  const D: Drawing = {
    inner: HUB, get extent() { return bands[bands.length - 1][1]; },
    get rim() { return bands[0][1]; },
    get core() { return bandsFor(depthOf(E.menu), 0, MAIN).at(-1)![1]; }, closeMs: 120, fireMs: 210,
    open(t) {
      bands = bandsFor(depthOf(E.menu), E.room, MAIN);
      // after an edit the engine hands us the folders that still exist; otherwise this is a fresh start
      const path = E.path.slice();
      base = path.slice(0, path.length >= base.length && base.every((b, i) => path[i].id === b.id) ? base.length : 0);
      if (!path.length) pages = new Map();
      open = []; tip = null;
      let lv = plan();
      for (const n of path.slice(base.length, base.length + bands.length - 1)) {
        const i = lv[open.length]?.items.findIndex((x) => x.node?.id === n.id) ?? -1;
        if (i < 0) break;
        open.push(i); lv = plan();
      }
      reset(t);
      for (const f of fans) f.open.snap(1);
    },
    show(path, index) {
      bands = bandsFor(depthOf(E.menu), E.room, MAIN);
      const nodes: NodeT[] = [];
      let lv = E.menu;
      for (const i of path) { const n = lv[i]; if (!n) break; nodes.push(n); lv = n.children ?? []; }
      const skip = Math.max(0, nodes.length + (index === null ? 0 : 1) - bands.length);
      base = nodes.slice(0, skip); pages = new Map();
      open = path.slice(skip, nodes.length).map((i, d) => turnTo(nodes[skip + d - 1], i, d));
      tip = index === null ? null : turnTo(nodes[nodes.length - 1], index, open.length);
      reset(E.now() - 1e4);
      for (const f of fans) f.open.snap(1);
      E.hl = tip;
    },
    hit(dx, dy) {
      const r = Math.hypot(dx, dy), a = angOf(dx, dy);
      let s: number[] = [];
      if (r >= HUB) {
        // the ring under the pointer, or the one inside it when there is no card in that direction: there is always an answer
        const p = plan(), sel = tip === null ? open : [...open, tip], n = p[0].items.length;
        if (p[2] && r > bands[1][1] + 2) { const i = within(p[2], a, 0.2); if (i !== null) s = [sel[0], sel[1], i]; }
        if (!s.length && r > bands[0][1] + 2 && p[1]) { const i = within(p[1], a, 0.12); if (i !== null) s = [sel[0], i]; }
        if (!s.length) s = [Math.floor(((a - E.turned + Math.PI / n + 2 * TAU) % TAU) / (TAU / n)) % n];
      }
      const t = s.length ? s[s.length - 1] : null, o = s.slice(0, -1);
      if (t !== tip || o.join() !== open.join()) { open = o; tip = t; sync(); E.hl = -1; /* so the engine sees a change, also to the same place on another ring */ }
      return t;
    },
    highlight(i) { tip = i; if (i === null) open = []; sync(); },
    enter(i) {
      if (open.length < bands.length - 1) {
        // the folder has already fanned out
        if (E.source === "keys") { open = [...open, i]; tip = 0; E.rest = 0; sync(); E.hl = 0; E.say(); } else E.dwellOff = true;
        return true;
      }
      const all = [...E.path, E.items[i].node!];
      E.go("in", E.ang(0), () => { base = all; E.path = all.slice(); });
      return true;
    },
    more(i) {
      const f = E.folder?.id ?? "";
      pages.set(f, (pages.get(f) ?? 0) + 1);
      if (!open.length) { tip = null; reset(E.now()); E.hl = null; E.wait(); return true; }
      tip = null; sync(); E.hl = null;
      if (E.source === "keys") { tip = E.hl = Math.min(i, E.items.length - 1); sync(); }
      E.say();
      return true;
    },
    back() {
      if (open.length) { tip = open[open.length - 1]; open = open.slice(0, -1); E.rest = 0; sync(); E.hl = tip; E.say(); }
      else if (base.length) { const up = base.slice(0, -1); E.go("out", 0, () => { base = up; E.path = up.slice(); }); }
      return true;
    },
    step(key) {
      if (tip === null) return false;
      if (key === "ArrowUp") { if (E.items[tip].folder) D.enter!(tip); return true; }
      if (key === "ArrowDown") { if (open.length || base.length) D.back!(); return true; }
      return false;
    },
    level(_, __, t) { open = []; tip = null; reset(t); },
    fire(_, t) { fireAt = t; },
    close(t) { closing = t; },
    error() { errAt = E.now(); face(); },
    frame(now, dt) {
      const p = ease.out5(prog(now, t0, 190)), out = closing ? ease.io(prog(now, closing, 110)) : 0, fz = fireAt ? prog(now, fireAt, 190) : 0;
      sc.setAttribute("opacity", f1(clamp(prog(now, t0, 60) + 0.3, 0, 1) * (1 - out)));
      const sweep = lerp(0.35, 1, p) * (1 - out * 0.5); // the deck fans out from the top, and folds up again
      fans = fans.filter((f) => { f.open.step(dt); if (f.gone && f.open.x < 0.04) { f.g.remove(); return false; } return true; });
      for (const f of fans) {
        const top = f.d === open.length && !f.gone, on = f.gone ? -1 : top ? tip ?? -1 : open[f.d] ?? -1, o = clamp(f.open.x, 0, 1.15), [r0, r1] = bands[f.d], n = f.items.length, mid = f.a0 + (f.step * n) / 2;
        f.g.style.opacity = String(clamp(o * 1.6, 0, 1) * (fireAt && !top ? 1 - fz : 1));
        f.cards.forEach((c, i) => {
          const is = i === on, s = f.pull[i].to(is ? 1 : 0);
          s.step(dt);
          const rest = is && top ? E.dwell : 0;
          const a = f.d ? lerp(mid, f.a0 + f.step * (i + 0.5), o) : E.turned + (E.ang(i, n) - E.turned) * sweep;
          const shake = is && top && now - errAt < 300 && !motion.still ? Math.sin((now - errAt) / 20) * 4 : 0;
          const [x, y] = pol(7 * s.x + 9 * rest + (is && top ? 46 * ease.out(fz) : 0) + shake - (f.d ? (1 - o) * 26 : 0), a);
          const d = sector(r0, r1, a - f.step / 2, a + f.step / 2, E.c.corner, E.c.gap);
          c.face.setAttribute("d", d); c.shadow.setAttribute("d", d);
          c.g.setAttribute("transform", `translate(${f1(x)} ${f1(y)})`);
          c.g.style.opacity = fireAt ? String(is && top ? 1 - fz * fz : 1 - prog(now, fireAt, 90)) : "";
          const m = pol((r0 + r1) / 2, a);
          c.inner.setAttribute("transform", `translate(${f1(m[0])} ${f1(m[1])})`);
          if (c.on !== is) { c.on = is; const [fill, ink] = colours(f, i, is); c.g.classList.toggle("on", is); c.face.style.fill = fill; c.g.style.color = ink; }
          const q = Math.min(f.step * 0.28, 0.2), h = (f.step / 2 - 0.06) * rest;
          c.folder?.setAttribute("d", arc(r1 - 5, a - q, a + q));
          c.rest.setAttribute("d", rest > 0.02 && (!f.items[i].folder || f.d === bands.length - 1) ? arc(r1 - 5, a - h, a + h) : "");
        });
      }
      hub.setAttribute("transform", `scale(${lerp(0.8, 1, p).toFixed(3)})`);
      hub.style.opacity = fireAt ? String(1 - prog(now, fireAt, 90)) : "";
    },
  };
  return D;
};
