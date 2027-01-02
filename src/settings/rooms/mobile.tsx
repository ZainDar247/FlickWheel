/** Mobile: the whole menu hangs from the ceiling and keeps its balance. Hang something elsewhere and everything swings. */
import { useLayoutEffect, useRef, useState } from "react";
import { clamp, f1, rnd, Spring } from "../../looks/kit";
import { LEAVES } from "../../looks/mobile";
import { paintOf } from "../../looks/palette";
import { pathTo } from "../../lib/treeOps";
import { CEILING, hang } from "./hang";
import { Acts, box, Choice, does, ENTER, Every, HOLD, Ic, Icons, item, Keys, KEYS, Kinds, label, MoreSheet, Name, part, Plain, pointer, REST, Saving, SvgSym, SWITCHES, Target, Todo, useDial, useDrag, useFrame, useMenu, useOptions, usePlace, vars, type Menu, type Options, type Place, type RoomProps } from "./kit";

interface Shape { turn: Spring; x: Spring; y: Spring }
function Wall({ m, animation }: { m: Menu; animation: boolean }) {
  const drag = useDrag(m), wall = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), [width, setWidth] = useState(860), { node: n } = m, open = new Set(n ? [...pathTo(m.menu, n.id), n.id] : []), { arms, w, h } = hang(m.menu, width, open);
  const tilt = useRef(new Map<string, Spring>()), shapes = useRef(new Map<string, Shape>()), was = useRef({ sel: m.sel, where: "" });
  useLayoutEffect(() => { const e = wall.current!, r = new ResizeObserver(() => setWidth(e.clientWidth)); setWidth(e.clientWidth); r.observe(e); return () => r.disconnect(); }, []);
  useFrame(animation, (now, dt, still) => {
    const e = wall.current, sv = svg.current;
    if (!e || !sv) return;
    const s = still ? 0 : now / 1000, r = e.getBoundingClientRect(), wind = still ? 0 : clamp((pointer.x - r.left) / r.width - 0.5, -0.5, 0.5), where = arms.map((a) => a.at.map((q) => q.n.id).join()).join("|"), moved = was.current.where !== "" && was.current.where !== where, picked = was.current.sel !== m.sel, bars = sv.querySelectorAll(".ab"), wires = sv.querySelectorAll(".aw"), hooks = sv.querySelectorAll(".ah2"), pos = new Map<string, [number, number]>(), live = new Set<string>();
    was.current = { sel: m.sel, where };
    let k = 0;
    arms.forEach((b, i) => {
      const id = b.f?.id ?? "", from = b.f ? pos.get(b.f.id)! : [b.x, 0];
      let t = tilt.current.get(id);
      if (!t) tilt.current.set(id, (t = new Spring(0, 34, 2.6)));
      if (!still && moved) t.v += (rnd(i + now) - 0.5) * 1.1;
      if (!still && picked) { const q = b.at.find((a) => a.n.id === m.sel); if (q) t.v += (q.x < b.x ? -1 : 1) * 0.25; }
      t.to((0.011 * Math.sin(s * 0.7 + i * 1.9) + wind * 0.03) * (b.depth ? 2 : 0.6)); t.step(dt);
      const c = Math.cos(t.x), z = Math.sin(t.x), ox = from[0], oy = b.f ? from[1] + b.drop : CEILING, at = (x: number): [number, number] => [ox + (x - b.x) * c, oy + (x - b.x) * z], xs = [...b.at.map((q) => q.x), b.x], p = at(Math.min(...xs)), q = at(Math.max(...xs));
      bars[i]?.setAttribute("d", b.at.length ? `M${f1(p[0])} ${f1(p[1])}Q${f1(ox)} ${f1(oy - 9)} ${f1(q[0])} ${f1(q[1])}` : "");
      hooks[i]?.setAttribute("d", `M${f1(ox)} ${f1(b.f ? from[1] + 86 : 0)}V${f1(oy - 3)}`);
      for (const a of b.at) {
        let g = shapes.current.get(a.n.id);
        const on = at(a.x);
        live.add(a.n.id);
        if (!g) shapes.current.set(a.n.id, (g = { turn: new Spring(0, 90, 4.5), x: new Spring(on[0], 120, 16), y: new Spring(on[1] + a.len, 120, 16) }));
        if (!still && picked && a.n.id === m.sel) g.turn.v += 4;
        g.x.to(on[0]); g.y.to(on[1] + a.len); g.x.step(dt); g.y.step(dt);
        g.turn.to(Math.sin(s * 0.9 + a.x) * (still ? 0 : 0.05) + t.x * 2); g.turn.step(dt);
        pos.set(a.n.id, [g.x.x, g.y.x]);
        const el = e.querySelector<HTMLElement>(`[data-m="${CSS.escape(a.n.id)}"]`);
        if (el) { el.style.transform = `translate(${f1(g.x.x)}px,${f1(g.y.x)}px)`; (el.firstElementChild as SVGElement).style.transform = `rotate(${f1(g.turn.x * 40)}deg)`; }
        wires[k++]?.setAttribute("d", `M${f1(on[0])} ${f1(on[1] - 2)}L${f1(g.x.x)} ${f1(g.y.x + 8)}`);
      }
    });
    for (const id of shapes.current.keys()) if (!live.has(id)) shapes.current.delete(id);
  });
  const all = arms.flatMap((a) => a.at.map((q) => ({ ...q, room: a.room })));
  return (
    <div className="hall2" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <div className="wall2" ref={wall} data-scroll="" {...box(null)}>
        <div style={{ width: w, height: h }} />
        <svg className="wrs" ref={svg} style={{ width: w, height: h }} aria-hidden="true">{arms.map((a) => <path key={"b" + (a.f?.id ?? "")} className="wi2 ab" />)}{all.map((q) => <path key={"w" + q.n.id} className="wi aw" />)}{arms.map((a) => <path key={"h" + (a.f?.id ?? "")} className="wi ah2" />)}</svg>
        {all.map(({ n: x, i, room }) => <button type="button" key={x.id} data-m={x.id} {...item(m, x, "x")} className={`hp ${paintOf(m.menu, x.id)}${x === n ? " on" : ""}`} style={x.color ? vars({ "--own": x.color }) : undefined}><svg viewBox="-44 -44 88 88" width="58" height="58" aria-hidden="true"><path className="sd" d={LEAVES[i % 4]} transform="translate(4 8)" /><path className="sh" d={LEAVES[i % 4]} /><SvgSym n={x} size={34} /></svg><span style={{ maxWidth: room }}>{label(x)}</span>{x.children && !open.has(x.id) && <em>{x.children.length}</em>}</button>)}
      </div>
      <aside data-scroll="">
        {n ? (
          <>
            <Name m={m} /><Todo m={m} />
            {n.children ? <><p>{n.children.length || "Nothing"} hanging from it.</p><button type="button" className="hg" onClick={() => m.add(false, n.id)}><Ic name="Plus" size={17} sw={2.2} />Hang something from it</button></> : <><p>{does(n)}</p><div className="kd" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <Ic name={k.icon} size={19} />}</Kinds></div><Target m={m} /></>}
            <div className="ico" role="group" aria-label="Icon"><Icons m={m} size={18} /></div><div className="ac"><Acts m={m} earlier="Left" later="Right" /></div>
          </>
        ) : <p>Choose a shape to read its label.</p>}
      </aside>
      {drag.ghost}
    </div>
  );
}

function Balance({ value, put, min, max, step, name, text, tail, off }: { value: number; put: (v: number) => void; min: number; max: number; step: number; name: string; text: string; tail: string; off?: boolean }) {
  const d = useDial<SVGSVGElement>(value, put, { min, max, step, label: name, text, by: "along" }), v = part(value, min, max);
  return <div className={"ba2" + (off ? " off" : "")}><svg viewBox="0 0 440 190" {...d}><path className="sd" d="M186 184L220 66L254 184Z" transform="translate(7 5)" /><path className="bl2" d="M186 184L220 66L254 184Z" /><g className="bm" style={{ transform: `rotate(${f1((v - 0.5) * 13)}deg)` }}><path className="wi2" d="M20 66H420" /><g transform="translate(36 66)"><path className="wi" d="M0 0V18" /><path className="ye" d={LEAVES[1]} transform="translate(0 40) scale(.6)" /></g><circle cx={f1(40 + v * 360)} cy="48" r="18" className="re" /></g></svg><p><b>{text}</b> {tail}</p></div>;
}
const Moves = ({ o, go }: { o: Options; go: (p: Place) => void }) => (
  <div className="op3" data-scroll="">
    <section><Balance name="Rest time" value={o.dwell} put={o.setDwell} min={0} max={1000} step={10} text={`${o.dwell} ms`} tail="of resting opens it" off={!o.rest} /><Choice name="Choose by" value={o.rest} options={REST} set={o.setRest} /></section>
    <section><Balance name="Size" value={o.size} put={o.setSize} min={40} max={150} step={5} text={`${o.size}%`} tail="of its normal size" /><Choice name="Wall" value={o.mode} options={[["light", "White wall"], ["dark", "Dark wall"]] as const} set={o.setMode} /></section>
    <section className="ky"><svg viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden="true"><path className="wi" d="M4 24Q200 -14 396 24" /></svg><button type="button" className="ks" onClick={o.record} title="Change the shortcut"><Keys o={o} ask="Press the new keys" /></button><p>{o.hold ? `Hold these for ${o.holdMs} ms and it drops in.` : "Press these and it drops in."}</p>{o.hold && <input type="range" aria-label="How long to hold" min={100} max={1500} step={50} value={o.holdMs} onChange={(e) => o.setHoldMs(+e.target.value)} />}<Choice name="Mouse button" value={o.mouse} options={KEYS} set={o.setMouse} /><Choice name="Press or hold" value={o.hold} options={HOLD} set={o.setHold} /></section>
    <section className="en"><h2>When you go into a folder</h2><Choice name="In a folder" value={o.enter} options={ENTER} set={o.setEnter} /></section>
    <section className="fl2"><svg viewBox="0 0 1000 16" preserveAspectRatio="none" aria-hidden="true"><path className="wi2" d="M10 8H990" /></svg>{SWITCHES.map((s, i) => { const on = o.flags[s.key]; return <button type="button" key={s.key} className={["red", "blue", "yellow", "ink"][i]} role="switch" aria-checked={on} onClick={() => o.flip(s.key)}><i /><svg viewBox="-44 -44 88 88" width="76" height="76" aria-hidden="true"><path className="sd" d={LEAVES[i]} transform="translate(4 8)" /><path className="sh" d={LEAVES[i]} />{on && <path className="tck" d="M-13 1L-4 10L14 -9" />}</svg><span>{s.text}</span></button>; })}</section>
    <Every o={o} go={go} />
  </div>
);

export function MobileRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), door = (p: Place, text: string, on = place === p) => <button type="button" aria-pressed={on} onClick={() => go(p)}>{text}</button>;
  return (
    <div className="rm mq">
      <header><h1>{r.name}</h1>{door("menu", "What hangs")}{door("options", "How it moves", place === "options" || place === "full")}{door("looks", "Looks")}{door("file", "File")}{place === "menu" && <><button type="button" onClick={() => m.add(false, null)}><Ic name="Plus" size={17} sw={2.2} />Shape</button><button type="button" onClick={() => m.add(true, null)}><Ic name="Plus" size={17} sw={2.2} />Arm</button></>}<i />{r.help}<Saving r={r} /></header>
      {place === "menu" ? <Wall m={m} animation={o.flags.animation} /> : place === "options" ? <Moves o={o} go={go} /> : <Plain r={r} place={place} />}
      <MoreSheet m={m} />
    </div>
  );
}
