/** Patch: a rack. Every folder is a module, and real cables show which item leads to which. Everything is on one screen. */
import { useRef } from "react";
import { clamp, f1, lerp, pol, set, Spring, TAU } from "../../looks/kit";
import { wireOf } from "../../looks/palette";
import type { NodeT } from "../../lib/types";
import { Acts, box, Choice, does, Every, groups, HOLD, Ic, Icons, item, Keys, KEYS, Kinds, label, MoreSheet, Name, part, Plain, plural, REST, Saving, Sym, SWITCHES, Target, Todo, useDial, useDrag, useFrame, useMenu, useOptions, usePlace, vars, type Enter, type Group, type Menu, type Options, type Place, type RoomProps } from "./kit";

const Jack = () => <svg className="jk" width="24" height="24" viewBox="-12 -12 24 24" aria-hidden="true"><path className="nu" d="M0 -11.5L10 -5.7V5.7L0 11.5L-10 5.7V-5.7Z" /><circle r="7.4" className="ba" /><circle r="4.4" className="ho" /></svg>;
const Screws = () => <><i className="s1" /><i className="s2" /></>;
const wire = (m: Menu, n: NodeT) => (n.color && CSS.supports("color", n.color) ? n.color : wireOf(m.menu, n.id));

function Module({ m, g: { n: f, list } }: { m: Menu; g: Group }) {
  return (
    <section className={"mo" + (f ? "" : " ma") + (f && f === m.node ? " on" : "")} style={vars({ "--c": f ? wire(m, f) : "var(--mu)" })} {...box(f)}>
      <Screws />
      <h2>{f ? <button type="button" {...item(m, f)}><span data-in={f.id}><Jack /></span><span>{label(f)}</span></button> : "Main ring"}</h2>
      <div className="rw" data-scroll="">
        {list.map((x) => <button type="button" key={x.id} {...item(m, x)} className={"jr" + (x === m.node ? " on" : "")}><Sym n={x} size={17} sw={1.9} /><span>{label(x)}</span>{x.children ? <span className="ou" data-out={x.id} style={vars({ "--c": wire(m, x) })}><Jack /></span> : <u />}</button>)}
      </div>
      <footer><button type="button" onClick={() => m.add(false, f?.id ?? null)}><Ic name="Plus" size={15} sw={2.2} />Item</button></footer>
    </section>
  );
}

interface Cable { y: Spring; px?: number }
/** Between two modules, where the cables go up to the tray. */
const GAP = 20;
/** A line along the points, with round corners. */
function route(at: [number, number][], r: number): string {
  let d = `M${f1(at[0][0])} ${f1(at[0][1])}`;
  for (let i = 1; i < at.length - 1; i++) {
    const [x, y] = at[i], to = ([a, b]: [number, number]) => { const l = Math.hypot(a - x, b - y) || 1, k = Math.min(r, l / 2) / l; return `${f1(x + (a - x) * k)} ${f1(y + (b - y) * k)}`; };
    d += `L${to(at[i - 1])}Q${f1(x)} ${f1(y)} ${to(at[i + 1])}`;
  }
  return d + `L${f1(at[at.length - 1][0])} ${f1(at[at.length - 1][1])}`;
}
function Rack({ m, animation }: { m: Menu; animation: boolean }) {
  const rack = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), cables = useRef(new Map<string, Cable>()), picked = useRef(m.sel), all = groups(m.menu);
  useFrame(animation, (now, dt, still) => {
    const rk = rack.current, sv = svg.current;
    if (!rk || !sv) return;
    const b = rk.getBoundingClientRect(), W = rk.scrollWidth, H = rk.clientHeight, nudge = picked.current !== m.sel;
    picked.current = m.sel;
    const list = [...rk.querySelectorAll<HTMLElement>("[data-out]")].flatMap((o) => {
      const id = o.dataset.out!, into = rk.querySelector(`[data-in="${CSS.escape(id)}"]`);
      return into ? [{ id, c: o.style.getPropertyValue("--c"), p: o.getBoundingClientRect(), q: into.getBoundingClientRect(), f: o.closest(".rw")!.getBoundingClientRect(), e: o.closest(".mo")!.getBoundingClientRect().right, on: m.sel === id || m.parent?.id === id }] : [];
    });
    sv.style.width = W + "px"; sv.style.height = H + "px";
    while (sv.children.length < list.length) { const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.innerHTML = `<path class="cs"/><path class="cc"/><path class="cx"/><path class="cu"/>` + `<circle r="8.5" class="p0"/><circle r="5" class="p1"/>`.repeat(2); sv.append(g); }
    while (sv.children.length > list.length) sv.lastChild!.remove();
    list.forEach((l, j) => {
      let c = cables.current.get(l.id);
      if (!c) cables.current.set(l.id, (c = { y: new Spring(0, 70, 5) }));
      if (nudge && l.on && !still) c.y.v += 90;
      const x0 = l.p.left + 12 - b.left + rk.scrollLeft, y0 = clamp(l.p.top + 12, l.f.top, l.f.bottom) - b.top, x1 = l.q.left + 12 - b.left + rk.scrollLeft, y1 = l.q.top + 12 - b.top;
      const lane = Math.min(5, 26 / list.length), same = list.filter((k) => k.e === l.e), gx = l.e - b.left + rk.scrollLeft + GAP / 2 + (same.indexOf(l) - (same.length - 1) / 2) * Math.min(5, 14 / same.length), ty = 8 + j * lane;
      if (c.px !== undefined && Math.abs(x1 - c.px) > 0.5) c.y.v += still ? 0 : 60; // its module was moved
      c.px = x1;
      c.y.to(0); c.y.step(dt);
      const g = sv.children[j] as SVGGElement, d = route([[x0, y0], [gx, y0], [gx, ty], [x1, ty + clamp(c.y.x, -5, 5)], [x1, y1]], 7);
      g.style.setProperty("--c", l.c); g.setAttribute("class", l.on ? "on" : "");
      for (let i = 0; i < 4; i++) g.children[i].setAttribute("d", d);
      (g.children[3] as SVGElement).style.strokeDashoffset = f1(still ? 0 : -now / 14);
      [[4, x0, y0], [5, x0, y0], [6, x1, y1], [7, x1, y1]].forEach(([i, x, y]) => set(g.children[i], { cx: f1(x), cy: f1(y) }));
    });
  });
  return <div className="modrack" ref={rack} data-scroll="">{all.map((g) => <Module key={g.n?.id ?? ""} m={m} g={g} />)}<svg className="cabs" ref={svg} aria-hidden="true" /></div>;
}

const A0 = -2.35, A1 = 2.35;
function Knob({ name, text, value, put, min, max, step, off }: { name: string; text: string; value: number; put: (v: number) => void; min: number; max: number; step: number; off?: boolean }) {
  const d = useDial<SVGSVGElement>(value, put, { min, max, step, label: name, text, from: A0, to: A1 }), a = lerp(A0, A1, part(value, min, max)), p = (r: number, q: number) => pol(r, q).map(f1).join(" ");
  return <div className={"kn" + (off ? " off" : "")}><svg viewBox="-60 -60 120 120" {...d}>{Array.from({ length: 11 }, (_, i) => <path key={i} className="tk" d={`M${p(49, lerp(A0, A1, i / 10))}L${p(i % 5 ? 53 : 57, lerp(A0, A1, i / 10))}`} />)}<circle r="42" className="k0" /><path className="k1" d={`M${Array.from({ length: 48 }, (_, i) => p(i % 2 ? 37 : 40, (TAU * i) / 48)).join("L")}Z`} /><circle r="29" className="k2" /><path className="kp" d={`M${p(14, a)}L${p(38, a)}`} /></svg><b>{text}</b><small>{name}</small></div>;
}
const Lever = ({ on, text, flip }: { on: boolean; text: string; flip: () => void }) => <button type="button" className="sw" role="switch" aria-checked={on} onClick={flip}><svg width="30" height="46" viewBox="-15 -23 30 46" aria-hidden="true"><circle r="11" className="nu" /><circle r="7" className="ho" /><path d={`M-3.4 0L-5.6 ${on ? -18 : 18}A5.6 5.6 0 0 ${on ? 1 : 0} 5.6 ${on ? -18 : 18}L3.4 0Z`} className="lv" /></svg><i /><span>{text}</span></button>;
const STAY: [Enter, string][] = [["pointer", "Pointer returns"], ["ring", "Ring follows"], ["none", "Stay"]];

function Lower({ m, o, go }: { m: Menu; o: Options; go: (p: Place) => void }) {
  const n = m.node;
  return (
    <div className="low">
      <section className="mo ed"><Screws />
        {n ? (
          <>
            <div className="dsp" style={vars({ "--wc": wire(m, n) })}><div><Sym n={n} size={30} sw={1.7} /></div><Name m={m} />{n.children ? <p>Module with {plural(n.children.length, "item")}</p> : <><p>{does(n)}</p><Target m={m} /></>}</div>
            <div className="eb" data-scroll=""><Todo m={m} />{!n.children && <div className="kd" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <><i /><Ic name={k.icon} size={19} /></>}</Kinds></div>}<div className="ico" role="group" aria-label="Icon"><Icons m={m} size={17} /></div><div className="ac"><Acts m={m} /></div></div>
          </>
        ) : <p>Choose an item.</p>}
      </section>
      <section className="mo tr2"><Screws /><h2>Trigger</h2><button type="button" className="ks" onClick={o.record} title="Change the shortcut"><Keys o={o} ask="Press the new keys" /></button><Choice name="Mouse button" value={o.mouse} options={KEYS} set={o.setMouse} /><Choice name="Press or hold" value={o.hold} options={HOLD} set={o.setHold} /></section>
      <section className="mo"><Screws /><h2>Envelope</h2><div className={"kns" + (o.hold ? " three" : "")}>{o.hold && <Knob name="Hold" text={`${o.holdMs} ms`} value={o.holdMs} put={o.setHoldMs} min={100} max={1500} step={50} />}<Knob name="Rest time" text={`${o.dwell} ms`} value={o.dwell} put={o.setDwell} min={0} max={1000} step={10} off={!o.rest} /><Knob name="Ring size" text={`${o.size}%`} value={o.size} put={o.setSize} min={40} max={150} step={5} /></div><Choice name="Choose by" value={o.rest} options={REST} set={o.setRest} /></section>
      <section className="mo"><Screws /><h2>Switches</h2><div className="sws">{SWITCHES.map((s) => <Lever key={s.key} on={o.flags[s.key]} text={{ startup: "Start with Windows", animation: "Animations", serverLights: "Server lights", saveMemory: "Save memory", checkForUpdates: "Daily updates" }[s.key]} flip={() => o.flip(s.key)} />)}</div><Choice name="In a folder" value={o.enter} options={STAY} set={o.setEnter} /><Every o={o} go={go}>Every option</Every></section>
    </div>
  );
}

export function PatchRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), drag = useDrag(m), plain = place === "looks" || place === "file" || place === "full", night = o.mode === "dark";
  return (
    <div className="rm pq" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <header><h1>{r.name}</h1>{plain ? <button type="button" onClick={() => go("menu")}><Ic name="ArrowLeft" size={16} sw={2} />Back to the rack</button> : <button type="button" onClick={() => m.add(true, null)}><Ic name="Plus" size={16} sw={2} />New module</button>}<i />
        <button type="button" onClick={() => o.setMode(night ? "light" : "dark")}><Ic name={night ? "Moon" : "Sun"} size={17} sw={2} />{night ? "Black panels" : "Cream panels"}</button><button type="button" aria-pressed={place === "looks"} onClick={() => go("looks")}>Looks</button><button type="button" aria-pressed={place === "file"} onClick={() => go("file")}>File</button>{r.help}<Saving r={r} /></header>
      {plain ? <Plain r={r} place={place} /> : <><Rack m={m} animation={o.flags.animation} /><div className="rail" /><Lower m={m} o={o} go={go} /></>}
      {drag.ghost}<MoreSheet m={m} />
    </div>
  );
}
