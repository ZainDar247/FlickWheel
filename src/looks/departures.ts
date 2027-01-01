/** Departures: a station board in the middle. Letters clatter to the name of what you point at, and the lamps count down. */
import type { Look } from "./engine";
import { showsName, symbol, type RingItem } from "./items";
import { clamp, cut, ease, el, esc, f1, lerp, motion, pol, prog } from "./kit";

const COLS = 11, CW = 20.5, LAMPS = 20, AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
interface Cell { g: SVGGElement; text: SVGTextElement; to: string; from: string; t: number; now: string; cls: string; done: string }

export const departures: Look = (E) => {
  const { c: o } = E, cs = o.centreSize / 100, wide = o.ringWidth / 100, is = o.iconSize / 100, ts = o.textSize / 100, ct = o.centreText / 100, sw = 1.9 * (o.iconStroke / 100);
  const FAMILY = E.family("'Barlow Semi',Bahnschrift,'Segoe UI',sans-serif"), NAME = `${o.weight} ${13 * ts}px ${FAMILY}`, W = (COLS * CW + 22) * cs, HALF = 52 * cs, GX = 36, GY = 28;
  const sc = el("g", {}, E.g), gates = el("g", {}, sc), board = el("g", { class: "d-b", transform: `scale(${cs})` }, sc);
  board.innerHTML = `<rect class="fr" x="${-(COLS * CW + 22) / 2}" y="-52" width="${COLS * CW + 22}" height="104" rx="7"/><text class="hd" y="-33" x="${-(COLS * CW + 22) / 2 + 13}"></text><g class="ce"></g><text class="su" y="31" text-anchor="middle"></text><g class="la">${Array.from({ length: LAMPS }, (_, i) => `<circle cx="${f1((i - 9.5) * 11)}" cy="43" r="2.4"/>`).join("")}</g>`;
  const head = board.querySelector(".hd")!, sub = board.querySelector(".su")!, lamps = board.querySelector(".la")!, row = board.querySelector(".ce")!;
  const cells: Cell[] = Array.from({ length: COLS }, (_, i) => {
    const g = el("g", { transform: `translate(${f1((i - (COLS - 1) / 2) * CW)} -8)` }, row);
    g.innerHTML = `<rect x="-9.4" y="-16" width="18.8" height="32" rx="2.2"/><text text-anchor="middle" y="9.4"></text><path d="M-9.4 0H9.4"/>`;
    return { g, text: g.querySelector("text")!, to: " ", from: " ", t: -1e9, now: " ", cls: "", done: "?" };
  });
  let t0 = 0, lt = -1e9, closing = 0, fireAt = 0, errAt = -1e9, count = -1, flaps: Element[] = [];

  /** Where a gate stands: in its own direction, as close to the board as it can without touching it. */
  const place = (a: number): [number, number] => {
    const s = Math.abs(Math.sin(a)) || 0.001, c = Math.abs(Math.cos(a)) || 0.001, x = W / 2 + GX + 8 * wide, y = HALF + GY + 8 * wide;
    return pol(Math.max(1 / Math.hypot(s / (x + 4), c / (y + 53 * wide)), Math.min(x / s, y / c)), a);
  };
  const write = (s: string, now: number, cls = "") => {
    let l = [...s.toLocaleUpperCase()];
    if (l.length > COLS) l = [...l.slice(0, COLS - 1).join("").trimEnd(), "…"];
    const pad = Math.floor((COLS - l.length) / 2);
    cells.forEach((c, i) => { const to = l[i - pad] ?? " "; if (c.to !== to) { c.from = c.to; c.to = to; c.t = now + Math.min(50, i * 5); } c.cls = cls; });
  };
  const gate = (it: RingItem, i: number) => {
    const sym = symbol(it, 22 * is, sw, E.images), name = showsName(it) || !sym;
    return `<g class="d-g"${it.color ? ` style="--own:${esc(it.color)}"` : ""}><rect class="sh" x="${-GX}" y="${1 - GY}" width="${2 * GX}" height="${2 * GY}" rx="5"/><g class="fl"><rect class="bo" x="${-GX}" y="${-GY}" width="${2 * GX}" height="${2 * GY}" rx="5"/><g transform="translate(0 ${sym && name ? -8 : 0})">${sym}</g>`
      + `${name ? `<text text-anchor="middle" y="${f1(sym ? 21 : 4.5 * ts)}">${esc(cut(it.label, 64, NAME))}</text>` : ""}${i < 9 ? `<text class="no" x="-30" y="-16">${i + 1}</text>` : ""}${it.folder && o.folderMarks ? `<path class="ar" d="M23 -23h7v7M30 -23l-8 8"/>` : ""}<path class="sp" d="M${-GX} 0H${GX}"/></g></g>`;
  };
  const mark = () => [...gates.children].forEach((g, i) => g.classList.toggle("on", i === E.hl));
  const say = (now: number) => {
    const it = E.hl === null ? undefined : E.items[E.hl], put = (h: string, s: string) => { head.textContent = h; sub.textContent = cut(s, 215 / ct, `600 13.5px ${FAMILY}`); };
    if (E.err) { write("Cancelled", now, "er"); put(it ? cut(it.label, 190, `600 13.5px ${FAMILY}`) : "", E.err); }
    else if (it) { write(it.label, now, "on"); put(it.kind === "node" ? `Gate ${E.hl! + 1}` : "", o.details ? it.sub : ""); }
    else if (E.folder) { write(E.folder.label ?? E.folder.id, now); put("You are in", E.folder.children!.length ? "Click here to go back" : "No departures yet"); }
    else {
      const d = new Date();
      write(o.idle === "nothing" ? "" : o.idle === "date" ? d.toLocaleDateString([], { day: "numeric", month: "short" }) : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, now);
      put("", E.items[0]?.kind === "add" ? "No departures yet" : "Choose a departure");
    }
  };
  const build = () => { gates.innerHTML = E.items.map(gate).join(""); flaps = [...gates.querySelectorAll(".fl")]; mark(); };

  return {
    inner: 44 * cs, get extent() { return Math.max(...[0, 0.5, 1, Math.PI / 2].map((a) => { const [x, y] = place(a); return Math.max(Math.abs(x) + GX, Math.abs(y) + GY); })) + 6; }, closeMs: 110, fireMs: 330,
    open(t) { t0 = t; lt = -1e9; closing = fireAt = 0; errAt = -1e9; for (const c of cells) { c.to = c.from = " "; c.t = -1e9; } build(); say(t); },
    highlight() { mark(); say(E.now()); },
    level(_, __, t) { lt = t; build(); say(t); },
    fire(_, t) { fireAt = t; head.textContent = "Departed"; },
    close(t) { closing = t; },
    error() { errAt = E.now(); say(errAt); },
    frame(now) {
      const p = ease.out5(prog(now, t0, 140)), out = closing ? ease.io(prog(now, closing, 105)) : fireAt ? ease.io(prog(now, fireAt, 100, 225)) : 0;
      sc.setAttribute("transform", `scale(${(lerp(0.94, 1, p) * (1 - 0.04 * out)).toFixed(3)})`);
      sc.setAttribute("opacity", f1(lerp(0.5, 1, p) * (1 - out)));
      for (const c of cells) {
        // three flaps, then the right letter: never longer than 145 ms after the choice
        const q = motion.still ? 1 : clamp((now - c.t) / 95, 0, 1), ch = q >= 1 ? c.to : now < c.t ? c.from : AZ[((c.to.codePointAt(0) ?? 0) * 7 + Math.floor(q * 3) * 11) % 26];
        if (ch !== c.now) { c.text.textContent = ch; c.now = ch; }
        c.text.setAttribute("transform", `scale(1 ${q < 1 && now >= c.t ? Math.max(0.12, Math.abs(Math.cos(((q * 3) % 1) * Math.PI))).toFixed(2) : 1})`);
        const cls = `${c.cls}${fireAt && !motion.still && Math.floor((now - fireAt) / 55) % 2 ? " off" : ""}`;
        if (c.done !== cls) { c.g.setAttribute("class", cls); c.done = cls; }
      }
      const since = Math.max(lt, t0 - 60), shake = now - errAt < 300 && !motion.still ? Math.sin((now - errAt) / 20) * 4 : 0;
      [...gates.children].forEach((g, i) => {
        const [x, y] = place(E.ang(i)), on = i === E.hl;
        g.setAttribute("transform", `translate(${f1(x + (on ? shake : 0))} ${f1(y)})`);
        flaps[i].setAttribute("transform", `translate(0 ${on ? -3 : 0}) scale(1 ${Math.max(0.06, ease.out(prog(now, since, 120, Math.min(60, i * 7)))).toFixed(3)})`);
      });
      const on = E.hl === null || !o.lamps ? 0 : Math.round((fireAt ? 1 : E.dwell) * LAMPS);
      if (count !== on) { count = on; [...lamps.children].forEach((c, i) => c.classList.toggle("on", i < on)); }
    },
  };
};
