/**
 * Runs a ring: where it is, which item the pointer or keyboard is on, resting, folders, pages, opening and closing.
 * A look only draws: it gets told what happened and is asked for a frame while the ring is open.
 *
 * It works on the SVG directly instead of through React, because springs and pointer feedback need a new picture every
 * frame, and the ring must be usable within a moment of the shortcut.
 */
import { isFolder } from "../lib/menuState";
import type { Behavior, NodeT } from "../lib/types";
import type { LookId } from "../lib/looks";
import { searchMenu, tellApart, type Found } from "../lib/search";
import { clamp, el, f1, lerp, angOf, Spring, TAU, motion } from "./kit";
import type { Light } from "../lib/bridge";
import { ADD, BACK, more, SAYS, toItem, type Images, type RingItem } from "./items";
import { FAMILIES, type Custom } from "./options";

export type Direction = "in" | "out" | "page";

/** What a look supplies. Lengths are in its own units; the engine scales the whole ring. */
export interface Drawing {
  /** Inside this radius the pointer is on the centre. */
  inner: number;
  /** Radius of everything it draws. */
  readonly extent: number;
  /** Where its items end, if it draws something outside them. */
  readonly rim?: number;
  /** The part of it that has to fit in any case, if the look can make do with less room; the size is only limited by this. */
  readonly core?: number;
  closeMs: number;
  /** How long the confirmation of a choice takes. */
  fireMs: number;
  /** The level, or its page, is new; also used to redraw without animation, with a start time long ago. */
  open(t: number): void;
  highlight(i: number | null, prev: number | null): void;
  level(dir: Direction, angle: number, t: number): void;
  fire(i: number, t: number): void;
  close(t: number): void;
  error(i: number): void;
  frame(now: number, dt: number): void;
  hit?(dx: number, dy: number): number | null;
  /** The look handles entering the folder by itself. */
  enter?(i: number): boolean;
  back?(): boolean;
  /** The look turns the page of this item's level by itself. */
  more?(i: number): boolean;
  /** An arrow key; true if the look dealt with it. */
  step?(key: string, dir: 1 | -1): boolean;
  /** Show this item, inside these folders (by position), in a preview. */
  show?(path: number[], index: number | null): void;
}
export type Look = (e: Engine) => Drawing;
/** `name`: for looks that show no names, or with too many items for them. */
export interface Tag { text: string; name: string; angle: number; on: boolean }

export interface EngineOptions {
  /** A fixed place in the middle of its box, for Settings. */
  embed?: boolean;
  /** Fit this radius instead of everything the look could need, for small pictures. */
  extent?: number;
  /** Called with the item to open. In a preview nothing is opened. */
  onRun?(node: NodeT): void;
  onClose?(): void;
  onSettings?(): void;
  /** Editor preview: clicking selects the item instead of using it. */
  onPick?(node: NodeT): void;
  /** Move the real pointer to the middle of the ring; false if it stays where it is. */
  warp?(x: number, y: number): boolean;
  /** The user is searching (or no longer is): what was typed, how much was found, and the folders the marked item is in. `tags`: what tells results with the same name apart, and in which direction they are. */
  onSearch?(s: { text: string; count: number; where: string[]; tags: Tag[] } | null): void;
  /** Something didn't open (the reason), or that is over (null). */
  onProblem?(text: string | null): void;
  images?: Images;
}

/** At most this many items on one ring; more go on further pages. */
export const CAPACITY = 12;
const HURRY = 0.55; // px per ms: faster than this is passing by, not resting

export class Engine {
  private whole: NodeT[] = [];
  /** What was typed to search the whole menu. The looks then simply get a menu that consists of what was found. */
  query = "";
  private found: Found[] = [];
  private from: { path: NodeT[]; page: number } = { path: [], page: 0 };
  get menu(): NodeT[] { return this.query ? this.found.map((f) => f.node) : this.whole; }
  set menu(m: NodeT[]) { this.whole = m; if (this.query) this.found = searchMenu(m, this.query, CAPACITY); }
  /** Whether the servers answer, by item. */
  lights: Record<string, Light> = {};
  /** Some are known now, or changed. The lights that are on the ring change colour without drawing it again. */
  setLights(now: Record<string, Light>, all = false) {
    const before = this.lights;
    this.lights = all ? now : { ...before, ...now };
    if (!this.isOpen || this.closing) return;
    if (Object.keys(this.lights).length !== Object.keys(before).length) return this.refresh();
    for (const c of this.g.querySelectorAll<SVGElement>("[data-light]")) c.dataset.is = this.lights[c.dataset.light!] ?? "grey";
    this.items.forEach((it, i) => { const l = it.node && this.lights[it.node.id]; if (!l || it.light === l) return; it.light = l; it.sub = SAYS[l]; if (i === this.hl) { this.D.highlight(i, i); this.say(); } });
  }
  /** The trigger that opened the ring is still pressed. */
  held = false;
  private openedAt = 0;
  behavior: Pick<Behavior, "dwellMs" | "activation" | "moveRing"> = { dwellMs: 300, activation: "hover", moveRing: false };
  mode: "dark" | "light" = "dark";
  size = 1;

  items: RingItem[] = [];
  path: NodeT[] = [];
  page = 0;
  pages = 1;
  hl: number | null = null;
  err: string | null = null;
  isOpen = false;
  closing = false;
  source: "pointer" | "keys" = "pointer";
  /** Pointer relative to the middle of the ring, in the look's units. */
  dx = 0; dy = 0;
  rest = 0;
  dwellOff = false;
  /** Middle of the ring, and how far the pointer is allowed to be off it (near a screen edge). */
  cx = 0; cy = 0; private ox = 0; private oy = 0;
  px = new Spring(0, 900, 60); py = new Spring(0, 900, 60);

  readonly svg: SVGSVGElement;
  readonly g: SVGGElement;
  D!: Drawing;
  readonly embed: boolean;
  readonly images: Images;
  private live: HTMLElement;
  private armed = true;
  private settled = false;
  private wasOut = false;
  private mx = 0; private my = 0; private mt = 0;
  private speed = 0;
  private lastAngle = 0;
  private raf = 0; private last = 0;
  private timer: number | undefined;
  private speedUp = 1;
  private offset = 0; private heldAt: number | null = null;
  private off = new AbortController();

  constructor(readonly root: HTMLElement, readonly look: LookId, private make: Look, public c: Custom, private o: EngineOptions = {}) {
    this.embed = !!o.embed;
    this.images = o.images ?? (() => undefined);
    this.svg = el("svg", { class: "look-svg", width: "100%", height: "100%", role: "menu", "aria-label": "Radial menu" }, root);
    this.g = el("g", {}, this.svg);
    this.g.style.display = "none";
    this.remake(c);
    this.live = root.appendChild(document.createElement("div"));
    this.live.className = "sr-only";
    this.live.setAttribute("aria-live", "polite");

    if (this.embed) { const r = new ResizeObserver(() => { if (this.D.core) this.refresh(); this.apply(); }); r.observe(root); this.off.signal.addEventListener("abort", () => r.disconnect()); }

    const at = (e: MouseEvent): [number, number] => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const opt = { signal: this.off.signal };
    root.addEventListener("pointermove", (e) => this.move(...at(e)), opt);
    root.addEventListener("pointerdown", (e) => { if (e.button === 0) this.press(...at(e)); }, opt);
    root.addEventListener("pointerleave", () => { if (this.embed && !this.closing) this.setHl(null); }, opt);
    root.addEventListener("contextmenu", (e) => { e.preventDefault(); if (this.isOpen && !this.closing) { if (this.inFolder) this.back(); else if (!this.embed) this.close(); } }, opt);
    root.addEventListener("wheel", (e) => { if (this.isOpen && !this.closing && this.pages > 1) { e.preventDefault(); this.turn(e.deltaY > 0 ? 1 : -1, undefined, true); } }, { ...opt, passive: false });
  }

  /** Draw it with other customizations. The looks read them once, when they are set up. */
  remake(c: Custom) {
    const now = this.heldAt ?? this.now();
    this.c = c;
    this.speedUp = c.speed / 100;
    if (this.heldAt === null) this.offset = performance.now() - now / this.speedUp; // the clock goes on from where it was
    this.g.replaceChildren();
    this.g.style.opacity = String(c.opacity / 100);
    const { x, y } = { x: this.px.x, y: this.py.x };
    this.px = new Spring(x, 900, 60); this.py = new Spring(y, 900, 60);
    this.D = this.make(this);
    this.px.snap(x); this.py.snap(y);
  }
  /** The typeface for measuring and drawing: the user's, or the look's own. */
  family(own: string) { return FAMILIES[this.c.font] ?? own; }
  /** The item as this ring shows it. */
  item = (n: NodeT): RingItem => {
    const it = toItem(n), { show } = this.c, pic = !!n.image && (n.display ?? "image").startsWith("image");
    const light = this.lights[n.id];
    if (light) { it.light = light; it.sub = SAYS[light]; }
    if (this.c.capitals) it.label = it.label.toLocaleUpperCase();
    if (show === "both") it.display = pic ? "image+text" : "icon+text"; else if (show === "icons") it.display = pic ? "image" : "icon"; else if (show === "names") it.display = "text";
    return it;
  };

  destroy() {
    this.off.abort();
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.timer);
    this.svg.remove();
    this.live.remove();
  }

  // ---------------- clock ----------------
  /** Time for animations. It stands still while the window isn't on screen yet, so the opening is seen from its start. */
  now() { return this.heldAt ?? (performance.now() - this.offset) * this.speedUp; }
  hold() { if (this.heldAt === null) this.heldAt = this.now(); }
  release() { if (this.heldAt !== null) { this.offset = performance.now() - this.heldAt / this.speedUp; this.heldAt = null; } }

  private run() {
    if (this.raf) return;
    this.last = this.now();
    const loop = () => {
      this.raf = 0;
      if (!this.isOpen) return;
      const now = this.now(), passed = Math.max(0, now - this.last);
      this.last = now;
      this.tick(now, Math.min(passed, 34) / 1000, Math.min(passed / this.speedUp, 250));
      if (this.isOpen) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  // ---------------- layout ----------------
  private get W() { return this.root.clientWidth; }
  private get H() { return this.root.clientHeight; }
  /** The ring as large as the user wants it would not fit here. */
  get shrunk() { return this.scale < this.size - 0.005; }
  /** Shrinks when the ring would not fit. */
  get scale() { return Math.min(this.size, Math.max(0.2, (Math.min(this.W, this.H) / 2 - (this.o.extent ? 4 : 8)) / (this.o.extent ?? this.D.core ?? this.D.extent))); }
  /** How far out there is room to draw, in the look's units. */
  get room() { return (Math.min(this.W, this.H) / 2 - 8) / this.scale; }
  get folder(): NodeT | null { return this.path[this.path.length - 1] ?? null; }
  /** Is there something to go back to? */
  get inFolder() { return this.path.length > 0; }
  /** How far the whole ring is turned. */
  get turned() { return (this.c.rotation / 360) * TAU; }
  ang(i: number, n = this.items.length) { return (TAU / n) * i + this.turned; }

  private level(): NodeT[] { return this.path.length ? this.folder!.children ?? [] : this.menu; }

  build() {
    const lv = this.level();
    this.pages = 1;
    if (!lv.length) this.items = this.path.length ? [BACK, ADD] : [ADD];
    else if (lv.length <= CAPACITY) { this.page = 0; this.items = lv.map(this.item); }
    else {
      const size = CAPACITY - 1;
      this.pages = Math.ceil(lv.length / size);
      this.page = ((this.page % this.pages) + this.pages) % this.pages;
      this.items = [...lv.slice(this.page * size, (this.page + 1) * size).map(this.item), more(this.page, this.pages)];
    }
  }

  private place(x: number, y: number, snap: boolean) {
    const m = this.D.extent * this.scale + 10, { W, H } = this;
    this.cx = this.embed || W <= 2 * m ? W / 2 : clamp(x, m, W - m);
    this.cy = this.embed || H <= 2 * m ? H / 2 : clamp(y, m, H - m);
    this.ox = this.oy = 0;
    const moved = this.cx !== x || this.cy !== y;
    if (this.embed) { /* the pointer has to visit the centre first, see `armed` */ }
    else if (moved && this.warp()) this.armed = false; // moves from before the pointer was put back don't count
    else { this.ox = x - this.cx; this.oy = y - this.cy; } // can't move the pointer: count from where it is
    if (snap) { this.px.snap(this.cx); this.py.snap(this.cy); } else { this.px.to(this.cx); this.py.to(this.cy); }
  }
  private warp() { return !this.embed && !!this.o.warp?.(this.cx, this.cy); }
  private apply() {
    if (this.embed) { this.cx = this.W / 2; this.cy = this.H / 2; this.px.snap(this.cx); this.py.snap(this.cy); } // its box may have changed size
    this.g.setAttribute("transform", `translate(${f1(this.px.x)} ${f1(this.py.x)}) scale(${this.scale.toFixed(4)})`);
  }
  private rel(x: number, y: number): [number, number] { return [(x - this.ox - this.cx) / this.scale, (y - this.oy - this.cy) / this.scale]; }
  private hit(dx: number, dy: number): number | null {
    if (this.D.hit) return this.D.hit(dx, dy);
    const n = this.items.length;
    if (!n || Math.hypot(dx, dy) < this.D.inner) return null;
    return Math.floor(((angOf(dx, dy) - this.turned + TAU / n / 2 + 2 * TAU) % TAU) / (TAU / n)) % n;
  }

  // ---------------- open, redraw, close ----------------
  /** `path`: start inside this folder; its centre leads back to the whole menu. */
  openAt(x: number, y: number, path: NodeT[] = []) {
    window.clearTimeout(this.timer);
    this.solved();
    this.query = ""; this.o.onSearch?.(null);
    this.held = false; this.openedAt = performance.now();
    Object.assign(this, { closing: false, isOpen: true, path, page: 0, hl: null, err: null, rest: 0, mx: x, my: y, source: "pointer", wasOut: false, dwellOff: false, armed: true, speed: 0, dx: 0, dy: 0 });
    this.g.style.display = "";
    this.place(x, y, true);
    this.build();
    const t = this.now();
    this.D.open(t);
    this.apply();
    this.D.frame(t, 0);
    this.say();
    this.run();
  }

  /** Draw the same thing again after the menu, colours, fonts or a picture changed. */
  refresh() {
    if (!this.isOpen || this.closing) return;
    // the menu may have been edited: find our way back by id, as far as it still exists
    let lv = this.menu;
    const path: NodeT[] = [];
    for (const p of this.path) { const n = lv.find((c) => c.id === p.id); if (!n || !isFolder(n)) break; path.push(n); lv = n.children!; }
    this.path = path;
    const keep = this.hl;
    this.build();
    this.hl = keep !== null && keep < this.items.length ? keep : null;
    this.D.open(this.now() - 1e4);
    if (this.hl !== null) this.D.highlight(this.hl, null);
    this.apply();
    if (this.settled) this.settle(); // a still picture has no next frame that would put things in place
  }

  close() {
    if (!this.isOpen || this.closing) return;
    this.D.close(this.now());
    this.end(this.D.closeMs, () => this.o.onClose?.());
  }
  /** Gone at once: the window is no longer there. */
  hide() { window.clearTimeout(this.timer); this.release(); this.solved(); this.isOpen = this.closing = false; this.hl = null; this.g.style.display = "none"; }

  private end(ms: number, then?: () => void) {
    this.closing = true;
    window.clearTimeout(this.timer);
    const done = () => { this.hide(); then?.(); };
    if (motion.still) done(); else this.timer = window.setTimeout(done, ms / this.speedUp);
  }

  // ---------------- pointer and choosing ----------------
  private move(x: number, y: number) {
    const now = performance.now(), d = Math.hypot(x - this.mx, y - this.my), dt = Math.max(1, now - this.mt);
    this.mt = now;
    this.speed = lerp(this.speed, d / dt, 0.5);
    this.mx = x; this.my = y;
    if (!this.isOpen || this.closing) return;
    if (d > 0) this.source = "pointer";
    const [dx, dy] = this.rel(x, y);
    if (!this.armed) {
      // after the ring or the pointer was moved: wait until the pointer is seen in the middle, never assume it
      if (Math.hypot(dx, dy) >= this.D.inner) return;
      this.armed = true;
    }
    this.dx = dx; this.dy = dy;
    // while typing, a hand that touches the mouse doesn't take the mark off what was found; asking a look where the pointer is can already move it
    const found = !!this.query && !this.path.length;
    if (found && Math.hypot(dx, dy) < this.D.inner) { this.source = "keys"; return; }
    const h = this.hit(dx, dy);
    if (found && h === null) { this.source = "keys"; return; }
    if (h !== null) this.wasOut = true;
    this.setHl(h);
  }

  setHl(i: number | null) {
    if (i === this.hl) return;
    const prev = this.hl;
    this.hl = i; this.rest = 0; this.dwellOff = false;
    if (i !== null) this.solved();
    this.D.highlight(i, prev);
    this.say();
    this.tellSearch();
  }

  private solved() { if (this.err !== null) { this.err = null; this.o.onProblem?.(null); } }

  /** Tell screen readers where we are. */
  say() {
    const it = this.hl === null ? undefined : this.items[this.hl];
    const text = it ? [it.label, it.sub].filter(Boolean).join(". ") : this.folder?.label ?? "";
    if (!this.embed && this.live.textContent !== text) this.live.textContent = text;
  }

  /** The trigger was let go. On an item that chooses it: press, move, let go. Right after the opening it was only a tap. */
  letGo() {
    const was = this.held;
    this.held = false;
    if (!was || !this.isOpen || this.closing || performance.now() - this.openedAt < 200) return;
    if (this.source === "pointer" && this.armed && this.hl !== null) this.choose(this.hl, true);
  }

  // ---------------- searching ----------------
  /** Show what has this in its name, wherever it is in the menu. Without text: back to where the search began. */
  search(text: string) {
    if (!this.query && text) this.from = { path: this.path, page: this.page };
    const found = text ? searchMenu(this.whole, text, CAPACITY) : [];
    this.query = text;
    this.solved();
    if (!text || found.length) {
      this.found = found;
      this.path = text ? [] : this.from.path; this.page = text ? 0 : this.from.page;
      this.source = "keys";
      this.rest = 0; this.wasOut = false; this.hl = null;
      this.build();
      this.D.open(this.now() - 1e4);
      if (text) { this.hl = 0; this.D.highlight(0, null); }
      this.say();
      if (tellApart(found).some(Boolean)) this.makeRoom();
    }
    this.nothing = !!text && !found.length;
    this.tellSearch();
  }
  /** Near an edge of the screen: move inwards, so that there is a place for the tags next to the items. */
  private makeRoom() {
    if (this.embed) return;
    const mx = (this.D.rim ?? this.D.extent) * this.scale + 165, my = this.D.extent * this.scale + 92, { W, H } = this;
    const x = W < 2 * mx ? this.cx : clamp(this.cx, mx, W - mx), y = H < 2 * my ? this.cy : clamp(this.cy, my, H - my);
    if (x === this.cx && y === this.cy) return;
    this.cx = x; this.cy = y;
    this.px.to(x); this.py.to(y);
    this.ox = this.oy = 0;
    if (this.warp()) this.armed = false; // the pointer goes along; it counts again once it is seen in the middle
  }
  /** Nothing has the text in its name; the ring still shows the last things that were found. */
  private nothing = false;
  private tellSearch() {
    if (!this.query) return this.o.onSearch?.(null);
    const id = this.hl === null ? undefined : this.items[this.hl]?.node?.id;
    const tags = this.path.length || this.nothing ? [] : tellApart(this.found).flatMap((text, i) => (text ? [{ text, name: this.items[i].label, angle: this.ang(i), on: i === this.hl }] : []));
    this.o.onSearch?.({ tags, text: this.query, count: this.nothing ? 0 : this.found.length, where: this.path.length ? [] : this.found.find((f) => f.node.id === id)?.where ?? [] });
  }

  private press(x: number, y: number) {
    if (!this.isOpen || this.closing) return;
    this.armed = true; // a click says clearly enough where the pointer is
    this.move(x, y);
    const [dx, dy] = this.rel(x, y), h = this.hit(dx, dy);
    if (h !== null) this.choose(h, true);
    else if (this.inFolder) this.back();
    else if (!this.embed) this.close();
  }

  choose(i: number, clicked = false) {
    const it = this.items[i];
    if (!it || this.closing) return;
    const a = this.ang(i);
    this.rest = 0;
    if (this.o.onPick) { if (it.node) this.o.onPick(it.node); else if (it.kind === "more") { if (!this.D.more?.(i)) this.turn(1, a); } else if (it.kind === "back") this.back(); return; }
    if (it.kind === "back") return this.back();
    if (it.kind === "more") { if (!this.D.more?.(i)) this.turn(1, a); return; }
    if (it.kind === "add") { if (this.o.onSettings) { this.finish(i); this.o.onSettings(); } return; }
    if (it.folder) {
      if (this.D.enter?.(i)) return;
      return this.go("in", a, () => this.path.push(it.node!));
    }
    if (!it.node!.action && !clicked) { this.dwellOff = true; return; } // resting on an unfinished item does nothing
    this.finish(i);
    this.o.onRun?.(it.node!);
  }

  /** How long the window should stay after a choice, for the confirmation. */
  get linger() { return motion.still ? 0 : this.D.fireMs / this.speedUp; }
  /** Confirm the choice while the program is being started. */
  private finish(i: number) {
    this.D.fire(i, this.now());
    this.end(this.D.fireMs);
  }

  /** It didn't open after all: bring the ring back and say so. */
  fail(message: string, node: NodeT) {
    window.clearTimeout(this.timer);
    this.closing = false; this.isOpen = true;
    this.g.style.display = "";
    const i = this.items.findIndex((it) => it.node?.id === node.id);
    this.D.open(this.now() - 1e4);
    this.hl = i >= 0 ? i : null;
    if (this.hl !== null) this.D.highlight(this.hl, null);
    this.err = message; this.dwellOff = true;
    if (this.hl !== null) this.D.error(this.hl);
    this.o.onProblem?.(message);
    this.live.textContent = `${node.label ?? node.id} didn't open. ${message}`;
    this.run();
  }

  back() {
    if (this.closing || this.D.back?.()) return;
    if (this.path.length) this.go("out", this.lastAngle, () => this.path.pop());
  }
  /** `stay`: the ring and the pointer keep their places, for the wheel and the keyboard. */
  turn(d: 1 | -1, a = (d * Math.PI) / 2, stay = false) { if (this.pages > 1) this.go("page", a, () => { this.page += d; }, stay); }

  /** Something else is under the pointer now: put it back in the middle, or wait until it goes there. */
  wait() {
    if (this.source !== "pointer") return;
    this.warp();
    this.ox = this.oy = 0;
    this.dx = this.dy = 0;
    this.armed = false;
  }

  go(dir: Direction, a: number, change: () => void, stay = false) {
    if (dir === "in") this.lastAngle = a;
    change();
    this.solved();
    if (dir !== "page") this.page = 0;
    Object.assign(this, { hl: null, rest: 0, wasOut: false, err: null });
    if (this.source === "pointer" && !stay) {
      if (this.behavior.moveRing && !this.embed) { this.place(this.mx, this.my, false); this.armed = true; } // the ring comes to the pointer
      else this.wait(); // the ring stays; the pointer goes back to the middle
    }
    this.build();
    this.D.level(dir, a, this.now());
    if (this.source === "keys") { this.hl = 0; this.D.highlight(0, null); }
    this.say();
  }

  /** Editor preview: show the level with this item in it. */
  show(path: NodeT[], id: string | null) {
    const idx: number[] = [];
    let lv = this.menu;
    for (const p of path) { idx.push(lv.findIndex((n) => n.id === p.id)); lv = p.children ?? []; }
    const i = lv.findIndex((n) => n.id === id);
    this.source = "keys";
    if (this.D.show) { this.path = []; this.page = 0; this.build(); this.D.show(idx, i >= 0 ? i : null); return; }
    this.path = path.slice();
    this.page = lv.length > CAPACITY && i >= 0 ? Math.floor(i / (CAPACITY - 1)) : 0;
    this.build();
    this.hl = null;
    this.D.open(this.now() - 1e4);
    const at = this.items.findIndex((it) => it.node?.id === id);
    if (at >= 0) { this.hl = at; this.D.highlight(at, null); }
  }

  // ---------------- resting ----------------
  private dwellFor(it: RingItem) { const ms = this.behavior.dwellMs; return it.folder || it.kind !== "node" ? Math.min(180, ms) : ms; }
  /** 0..1 while the pointer rests on an item. */
  get dwell() {
    const it = this.hl === null ? undefined : this.items[this.hl];
    return it && !this.dwellOff ? clamp(this.rest / Math.max(1, this.dwellFor(it)), 0, 1) : 0;
  }

  key(e: KeyboardEvent) {
    if (!this.isOpen || this.closing || e.altKey || e.metaKey) return;
    const n = this.items.length, typing = !!this.query && !this.path.length; // in a folder that was found, the keys work as usual
    const mv = (d: 1 | -1) => {
      e.preventDefault();
      this.source = "keys";
      if (this.D.step?.(e.key, d)) return;
      this.setHl(this.hl === null ? (d > 0 ? 0 : n - 1) : (this.hl + d + n) % n);
    };
    switch (e.key) {
      case "Escape": e.preventDefault(); return this.close();
      case "ArrowRight": case "ArrowDown": return mv(1);
      case "ArrowLeft": case "ArrowUp": return mv(-1);
      case "Tab": return mv(e.shiftKey ? -1 : 1);
      case "Backspace": if (typing) { e.preventDefault(); return this.search([...this.query].slice(0, -1).join("")); } e.preventDefault(); this.source = "keys"; return this.back();
      case "PageDown": e.preventDefault(); this.source = "keys"; return this.turn(1);
      case "PageUp": e.preventDefault(); this.source = "keys"; return this.turn(-1);
      case "Enter": case " ":
        if (e.key === " " && typing) break;
        e.preventDefault(); this.source = "keys";
        if (typing && this.nothing) return;
        if (this.hl !== null) this.choose(this.hl, true); return;
    }
    if (e.ctrlKey) return;
    if (!typing && /^[1-9]$/.test(e.key) && +e.key <= n) { this.source = "keys"; this.setHl(+e.key - 1); return this.choose(+e.key - 1, true); }
    if ([...e.key].length === 1) {
      e.preventDefault();
      if (this.query && !typing) { const { from } = this; this.query = ""; this.search(e.key); this.from = from; } // typing in a folder that was found starts over
      else this.search(this.query + e.key);
    }
  }

  /** `dt`: step for the springs in seconds, kept small so they stay stable. `passed`: real time in ms, so that resting takes as long on a slow PC. */
  private tick(now: number, dt: number, passed: number) {
    if (performance.now() - this.mt > 30) this.speed *= 0.6;
    const it = this.hl === null ? undefined : this.items[this.hl];
    // with the trigger still pressed, folders open by resting on them also for those who click: no hand is free to do that
    const resting = (this.behavior.activation === "hover" || (this.held && !!it?.folder)) && this.source === "pointer" && !this.closing && !this.o.onPick;
    // only a pointer that is (nearly) still counts as resting; a fast pass starts over
    if (it && resting && !this.dwellOff) {
      this.rest = this.speed > HURRY ? 0 : this.rest + passed;
      if (this.rest >= this.dwellFor(it)) this.choose(this.hl!);
    } else if (!it && resting && this.wasOut && this.path.length && !this.D.hit) {
      this.rest += passed;
      if (this.rest > 450) this.back(); // resting on the centre goes back
    } else if (!it) this.rest = 0;
    this.px.step(dt); this.py.step(dt);
    this.apply();
    this.D.frame(now, dt);
  }

  /** Jump to the end of every running animation and draw that, for a still picture. */
  settle() { this.settled = true; let t = this.now(); for (let i = 0; i < 90; i++) this.D.frame((t += 16), 0.016); this.apply(); cancelAnimationFrame(this.raf); this.raf = 0; }
}
