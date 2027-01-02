/** Pond: a garden with a pond for every folder, and a koi that swims to what you choose. The options are things in the garden. */
import { useLayoutEffect, useRef, useState } from "react";
import { clamp, ease, f1, lerp, rnd, set, TAU } from "../../looks/kit";
import { Koi, padPath, petal, veins } from "../../looks/koi";
import type { NodeT } from "../../lib/types";
import { Acts, box, Choice, does, ENTER, Every, groups, HOLD, Ic, Icons, item, Keys, KEYS, Kinds, label, MoreSheet, Name, part, Plain, plural, REST, Saving, SvgSym, SWITCHES, Target, Todo, useDial, useDrag, useFrame, useMenu, useOptions, usePlace, vars, type Menu, type Options, type Place, type RoomProps } from "./kit";

/** Every leaf has its notch somewhere else, and keeps it. */
const notch = (id: string) => rnd([...id].reduce((s, c) => s * 7 + c.charCodeAt(0), 3) % 997) * TAU;

function Leaf({ m, n }: { m: Menu; n: NodeT }) {
  const on = m.node === n, a = notch(n.id);
  return (
    <button type="button" {...item(m, n, "x")} className={"lp" + (on ? " on" : "")}>
      <svg viewBox="-36 -36 72 72" width="72" height="72" aria-hidden="true" style={n.color ? vars({ "--own": n.color }) : undefined}>
        {on && <g className="lf">{Array.from({ length: 10 }, (_, j) => <path key={j} className="q0" d={petal(36, 9)} transform={`rotate(${j * 36})`} />)}</g>}
        <path className="pf" d={padPath(28, a)} /><path className="pv" d={veins(28, a)} />
        {n.children && <><path className="bd" d={petal(15, 5)} transform="translate(20 -14)" /><path className="bd" d={petal(13, 4)} transform="translate(20 -14) rotate(38)" /></>}
        <SvgSym n={n} size={24} />
      </svg>
      <span>{label(n)}</span>
    </button>
  );
}

type Box = [x: number, y: number, w: number, h: number];
function Garden({ m, animation }: { m: Menu; animation: boolean }) {
  const drag = useDrag(m), all = groups(m.menu), garden = useRef<HTMLDivElement>(null), fish = useRef<SVGSVGElement>(null), [ponds, setPonds] = useState<Map<string, Box>>(new Map()), { node: n } = m;
  const swim = useRef<{ koi: Koi; shade: Koi; rings: [number, number, number][]; sel: string | null; goal: [number, number] } | null>(null);
  // where the ponds are, for the streams between them and so that the fish stay in the water
  useLayoutEffect(() => {
    const g = garden.current!, measure = () => setPonds((was) => {
      const o = g.getBoundingClientRect(), now = new Map([...g.querySelectorAll<HTMLElement>(".pd")].map((e): [string, Box] => { const r = e.getBoundingClientRect(); return [e.dataset.pond!, [Math.round(r.left - o.left + g.scrollLeft), Math.round(r.top - o.top + g.scrollTop), Math.round(r.width), Math.round(r.height)]]; }));
      return JSON.stringify([...now]) === JSON.stringify([...was]) ? was : now;
    });
    measure();
    const size = new ResizeObserver(measure);
    for (const e of g.querySelectorAll(".pd")) size.observe(e);
    return () => size.disconnect();
  }, [m.menu]);
  useFrame(animation, (now, dt, still) => {
    const g = garden.current, sv = fish.current, main = ponds.get("");
    if (!g || !sv || !main) return;
    const o = g.getBoundingClientRect(), leaf = g.querySelector(".lp.on") ?? g.querySelector(".pd.on .lp") ?? g.querySelector(".lp"), r = leaf?.getBoundingClientRect(), goal: [number, number] = r ? [r.left + r.width / 2 - o.left + g.scrollLeft, r.top + 37 - o.top + g.scrollTop] : [main[0] + 80, main[1] + 60], k = sv.querySelectorAll<SVGGElement>(".k");
    const s = (swim.current ??= { koi: new Koi(goal[0] - 120, goal[1] + 60, 74).mount(k[1]), shade: new Koi(goal[0] + 200, goal[1], 50, []).mount(k[0]), rings: [], sel: m.sel, goal });
    if (s.sel !== m.sel) { s.sel = m.sel; s.rings = [...s.rings, [...goal, now] as [number, number, number]].slice(-5); }
    const t = now / 1000, far = Math.hypot(s.koi.p[0][0] - goal[0], s.koi.p[0][1] - goal[1]);
    if (!still) { s.koi.step(dt, goal[0] + 46 * Math.sin(t * 1.5), goal[1] + 46 * Math.cos(t * 1.5), far > 260 ? 2.2 : 1); s.shade.step(dt, main[0] + main[2] * (0.5 + 0.4 * Math.cos(t * 0.3)), main[1] + main[3] * (0.5 + 0.3 * Math.sin(t * 0.3))); }
    s.koi.draw(); s.shade.draw();
    sv.querySelectorAll<SVGElement>(".rp circle").forEach((c, i) => { const q = s.rings[i], z = q ? (now - q[2]) / 1000 : 1; c.style.opacity = z >= 1 || still ? "0" : f1(0.8 * (1 - z)); if (q && z < 1) set(c, { cx: f1(q[0]), cy: f1(q[1]), r: f1(24 + ease.out(z) * 110) }); });
  });
  const streams = all.slice(1).flatMap(({ n: f, parent }) => { const a = ponds.get(parent?.id ?? ""), b = ponds.get(f!.id); if (!a || !b) return []; const x0 = a[0] + a[2] / 2, y0 = a[1] + a[3] / 2, x1 = b[0] + b[2] / 2, y1 = b[1] + b[3] / 2, y = (y0 + y1) / 2; return [`M${x0} ${y0}C${x0} ${y} ${x1} ${y} ${x1} ${y1}`]; });
  const size = { height: Math.max(0, ...[...ponds.values()].map((b) => b[1] + b[3])) + 10 };
  return (
    <div className="gm" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <div className="gard" ref={garden} data-scroll="">
        <svg className="und" style={size} aria-hidden="true">{streams.map((d, i) => <path key={i} className="e" d={d} />)}{streams.map((d, i) => <path key={"w" + i} d={d} />)}</svg>
        {all.map(({ n: f, list, parent }) => (
          <section key={f?.id ?? ""} data-pond={f?.id ?? ""} className={"pd" + (f ? "" : " ma") + (f && f === n ? " on" : "")} {...box(f)}>
            <h2>{f ? <><button type="button" {...item(m, f)}>{label(f)}</button>{parent && <small>from {label(parent)}</small>}</> : "The ring"}</h2>
            <div>{list.map((x) => <Leaf key={x.id} m={m} n={x} />)}<button type="button" className="lp pls" aria-label={f ? `Add to ${label(f)}` : "Add to the ring"} title={f ? `Add to ${label(f)}` : "Add to the ring"} onClick={() => m.add(false, f?.id ?? null)}><Ic name="Plus" size={20} sw={2} /></button></div>
          </section>
        ))}
        <svg className="fis" ref={fish} style={size} aria-hidden="true"><defs><clipPath id="room-ponds">{[...ponds].map(([id, b]) => <rect key={id} x={b[0]} y={b[1]} width={b[2]} height={b[3]} rx="62" />)}</clipPath></defs><g clipPath="url(#room-ponds)"><g className="rp">{[0, 1, 2, 3, 4].map((i) => <circle key={i} />)}</g><g className="k k3" /><g className="k" /></g></svg>
        <button type="button" className="nw" onClick={() => m.add(true, null)}><Ic name="Plus" size={17} sw={2} />Dig a new pond</button>
      </div>
      <aside data-scroll="">
        {n ? <><Name m={m} /><Todo m={m} />{n.children ? <p>A pond with {plural(n.children.length, "leaf", "leaves")}.</p> : <><div className="kd" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <Ic name={k.icon} size={19} sw={1.8} />}</Kinds></div><p>{does(n)}</p><Target m={m} /></>}<div className="ico" role="group" aria-label="Icon"><Icons m={m} /></div><div className="ac"><Acts m={m} /></div></> : <p>Choose a leaf.</p>}
      </aside>
      {drag.ghost}
    </div>
  );
}

/** A bamboo spout that fills up and tips over at the pace of the rest time, so you see how long that is. */
function Spout({ ms, on, animation }: { ms: number; on: boolean; animation: boolean }) {
  const ref = useRef<SVGSVGElement>(null), start = useRef(0);
  useFrame(animation, (now, _, still) => {
    const s = ref.current;
    if (!s) return;
    const fill = Math.max(60, ms), run = on && !still, t = (now - start.current) % (fill + 760), tip = run && t > fill ? t - fill : -1, full = run ? clamp(t / fill, 0, 1) : 0.3, back = clamp((tip - 330) / 260, 0, 1), q = <T extends SVGElement>(c: string) => s.querySelector<T>(c)!;
    const a = tip < 0 ? -13 : tip < 130 ? lerp(-13, 27, (tip / 130) ** 2) : tip < 330 ? 27 : lerp(27, -13, 1 + 2.4 * (back - 1) ** 3 + 1.4 * (back - 1) ** 2);
    q(".tp").setAttribute("transform", `translate(217 92) rotate(${f1(a)})`);
    q(".lv2").setAttribute("d", `M${f1(80 - 84 * (tip < 0 ? full : Math.max(0, 1 - tip / 260)))} 0H80`);
    q(".wtr").style.opacity = on ? "1" : "0";
    q(".spl").setAttribute("d", tip > 60 && tip < 420 ? "M295 134Q304 150 305 182" : "");
  });
  return <svg className="sz" ref={ref} viewBox="0 0 420 210" aria-hidden="true"><ellipse cx="300" cy="186" rx="104" ry="18" className="wa" /><path className="rk" d="M232 190C228 168 250 158 268 166S296 190 268 196S236 200 232 190Z" /><path className="fa2" d="M68 26H196" /><path className="nd" d="M70 26H192M104 18v16M148 18v16" /><path className="wtr" d="M196 30Q206 34 207 84" /><rect x="212" y="84" width="11" height="106" rx="4" className="po2" /><g className="tp"><path className="fa2" d="M-92 0H84" /><path className="nd" d="M-52 -9v18M6 -9v18M50 -9v18" /><path className="lv2" /></g><path className="spl" /></svg>;
}
function Stream({ value, put, min, max, step, name, text, tail }: { value: number; put: (v: number) => void; min: number; max: number; step: number; name: string; text: string; tail: string }) {
  const d = useDial<HTMLDivElement>(value, put, { min, max, step, label: name, text, by: "along" });
  return <><div className="sm" {...d}><svg viewBox="0 0 400 46" preserveAspectRatio="none" aria-hidden="true"><path className="wa" d="M0 9Q60 1 130 8T280 7T400 9V38Q320 46 240 38T90 40T0 37Z" /></svg><svg className="le" style={{ left: `${part(value, min, max) * 100}%` }} viewBox="-22 -22 44 44" width="46" height="46" aria-hidden="true"><path className="pf" d={padPath(19, -0.6)} /><path className="pv" d={veins(19, -0.6)} /></svg></div><p><b>{text}</b> {tail}</p></>;
}
const Lotus = ({ on }: { on: boolean }) => <svg viewBox="-40 -40 80 64" width="88" height="70" aria-hidden="true"><path className="pf" d="M-34 12A34 11 0 1 1 34 12A34 11 0 1 1 -34 12Z" />{(on ? [-72, 72, -46, 46, -22, 22, 0] : [-16, 16, 0]).map((a, i) => <path key={a} className={i % 2 || a === 0 ? "q1" : "q0"} d={petal(on ? 36 : 29, on ? 9 : 7)} transform={`translate(0 12) rotate(${a})`} />)}</svg>;

function Things({ o, go }: { o: Options; go: (p: Place) => void }) {
  const night = o.mode === "dark";
  return (
    <div className="gd" data-scroll="">
      <section className="bam"><h2>{o.rest ? `The spout tips after ${o.dwell} ms` : "You click, the spout rests"}</h2><Spout ms={o.dwell} on={o.rest} animation={o.flags.animation} /><Stream name="Rest time" value={o.dwell} put={o.setDwell} min={0} max={1000} step={10} text={`${o.dwell} ms`} tail="of resting before something opens" /><Choice name="Choose by" value={o.rest} options={REST} set={o.setRest} /></section>
      <section className="lan"><h2>{night ? "Night" : "Day"}</h2><button type="button" aria-label={night ? "Dark. Put out the lantern for light" : "Light. Light the lantern for dark"} onClick={() => o.setMode(night ? "light" : "dark")}><svg viewBox="-80 -100 160 200" width="176" height="220" aria-hidden="true"><path className="rk" d="M0 -96L10 -78H-10ZM-58 -52Q0 -68 58 -52L40 -76H-40ZM-34 -52H34V-8H-34ZM-46 -8H46V6H-46ZM-14 6H14V66H-14ZM-44 66H44V82H-44Z" /><path className="wn" d="M-20 -44H20V-16H-20Z" /></svg></button><p>{night ? "Put out the lantern" : "Light the lantern"}</p></section>
      <section className="opens"><h2>Opens with</h2><button type="button" className="ks" onClick={o.record} title="Change the shortcut"><Keys o={o} ask="Press the new keys" /></button><Choice name="Mouse button" value={o.mouse} options={KEYS} set={o.setMouse} /><Choice name="Press or hold" value={o.hold} options={HOLD} set={o.setHold} />{o.hold && <Stream name="How long to hold" value={o.holdMs} put={o.setHoldMs} min={100} max={1500} step={50} text={`${o.holdMs} ms`} tail="of holding" />}</section>
      <section className="big"><h2>How large the pond is</h2><Stream name="Size" value={o.size} put={o.setSize} min={40} max={150} step={5} text={`${o.size}%`} tail="of its normal size" /><Choice name="In a folder" value={o.enter} options={ENTER} set={o.setEnter} /></section>
      <section className="lot">{SWITCHES.map((s) => <button type="button" key={s.key} role="switch" aria-checked={o.flags[s.key]} onClick={() => o.flip(s.key)}><Lotus on={o.flags[s.key]} /><span>{s.text}</span></button>)}</section>
      <Every o={o} go={go} />
    </div>
  );
}

export function PondRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), door = (p: Place, text: string, on = place === p) => <button type="button" aria-pressed={on} onClick={() => go(p)}>{text}</button>;
  return (
    <div className="rm pw">
      <header><h1>{r.name}</h1>{door("menu", "The ponds")}{door("options", "The garden", place === "options" || place === "full")}{door("looks", "Looks")}{door("file", "File")}<i />{r.help}<Saving r={r} /></header>
      {place === "menu" ? <Garden m={m} animation={o.flags.animation} /> : place === "options" ? <Things o={o} go={go} /> : <Plain r={r} place={place} />}
      <MoreSheet m={m} />
    </div>
  );
}
