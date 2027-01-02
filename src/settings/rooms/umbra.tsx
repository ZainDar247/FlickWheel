/** Umbra: a model made of plaster, lit by the pointer. What stands up is on, what lies flush is off, and a shadow is the measure of time. */
import { useRef } from "react";
import { f1, hull, pol, Spring, TAU, wrapPoints } from "../../looks/kit";
import { Acts, box, Choice, does, ENTER, Every, groups, HOLD, Ic, Icons, item, Keys, KEYS, KINDS, Kinds, label, MoreSheet, Name, Plain, pointer, REST, Saving, Sym, SWITCHES, Target, Todo, useDial, useDrag, useFrame, useMenu, useOptions, usePlace, vars, type Menu, type Options, type Place, type RoomProps } from "./kit";

const SOFT = [0.4, 0.72, 1];
/** How far something stands out of the wall. */
const up = (h: number) => ({ "data-h": h });
const choice = (on: boolean) => up(on ? 0.8 : 0);

/** Lets everything with up() cast a shadow away from the pointer. Shadows lie on the element with data-ground around it. */
function useLight(animation: boolean) {
  const ref = useRef<HTMLDivElement>(null), x = useRef(new Spring(300, 90, 17)), y = useRef(new Spring(40, 90, 17)), heights = useRef(new WeakMap<Element, Spring>());
  useFrame(animation, (_, dt) => {
    const root = ref.current;
    if (!root) return;
    x.current.to(pointer.x); y.current.to(pointer.y); x.current.step(dt); y.current.step(dt);
    const lx = x.current.x, ly = y.current.x, r0 = root.getBoundingClientRect(), writes: [HTMLElement, string][] = [], shadows: [SVGSVGElement, string[]][] = [];
    for (const g of root.querySelectorAll<HTMLElement>("[data-ground]")) {
      const o = g.getBoundingClientRect(), d = ["", "", ""], sx = lx - o.left + g.scrollLeft, sy = ly - o.top + g.scrollTop;
      for (const e of g.querySelectorAll<HTMLElement>("[data-h]")) {
        let s = heights.current.get(e);
        if (!s) heights.current.set(e, (s = new Spring(0, 260, 20)));
        s.to(+e.dataset.h!); s.step(dt);
        const h = Math.max(0, s.x), r = e.getBoundingClientRect();
        writes.push([e, f1(h)]);
        if (h < 0.03) continue;
        const X = r.left - o.left + g.scrollLeft, Y = r.top - o.top + g.scrollTop, W = r.width, H = r.height, cx = X + W / 2, cy = Y + H / 2, dx = cx - sx, dy = cy - sy, D = Math.hypot(dx, dy) || 1, far = Math.min(D * 0.2, 34) * h;
        SOFT.forEach((m, j) => {
          const ox = (dx / D) * far * m, oy = (dy / D) * far * m, q = 3, c: [number, number][] = [[X + q, Y], [X + W - q, Y], [X + W, Y + q], [X + W, Y + H - q], [X + W - q, Y + H], [X + q, Y + H], [X, Y + H - q], [X, Y + q]];
          d[j] += e.dataset.round !== undefined ? hull(cx, cy, W / 2, cx + ox, cy + oy, (W / 2) * (1 + 0.05 * h * m)) : wrapPoints([...c, ...c.map(([a, b]): [number, number] => [a + ox, b + oy])]);
        });
      }
      const svg = g.querySelector<SVGSVGElement>(":scope > .cast");
      if (svg) shadows.push([svg, d]);
    }
    for (const [e, h] of writes) if (e.style.getPropertyValue("--h") !== h) e.style.setProperty("--h", h);
    for (const [s, d] of shadows) d.forEach((p, j) => s.children[j].setAttribute("d", p || "M0 0"));
    root.style.setProperty("--lx", f1(lx - r0.left) + "px"); root.style.setProperty("--ly", f1(ly - r0.top) + "px");
  });
  return ref;
}
const Cast = () => <svg className="cast" aria-hidden="true"><path /><path /><path /></svg>;

function Model({ m }: { m: Menu }) {
  const drag = useDrag(m), { node: n } = m, all = groups(m.menu), k = m.menu.length, r = k > 10 ? 158 : 146, z = Math.min(88, r * Math.sin(Math.PI / Math.max(4, k)) * 1.76);
  return (
    <div className="mo" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <div className="floor" data-scroll="" data-ground="">
        <Cast />
        <div className="model">
          <div className="round" {...box(null)}>
            {m.menu.map((x, i) => { const [a, b] = pol(r, (TAU * i) / k); return <button type="button" key={x.id} {...item(m, x, "x")} className={"pu" + (x === n ? " on" : "") + (x.children ? " fo" : "")} style={vars({ left: f1(a) + "px", top: f1(b) + "px", "--z": f1(z) + "px" })} {...up(x === n ? 1.9 : 1)} data-round=""><Sym n={x} size={k > 10 ? 20 : 24} sw={1.7} />{z > 52 && <span>{label(x)}</span>}</button>; })}
            <div className="pl" {...up(0.4)} data-round=""><b>{k}</b>on the ring</div>
          </div>
          <div className="cos">
            {all.slice(1).map(({ n: f, list, parent }) => (
              <div key={f!.id} className={"co" + (f === n ? " on" : "")} {...box(f)}>
                <button type="button" className="cn" {...item(m, f!)}><Sym n={f!} size={17} sw={1.9} /><span>{label(f!)}</span>{parent && <small>in {label(parent)}</small>}</button>
                {list.map((x) => <button type="button" key={x.id} {...item(m, x)} className={"bl" + (x === n ? " on" : "")} {...up(x === n ? 1.7 : 0.8)}><Sym n={x} size={17} /><span>{label(x)}</span></button>)}
                <button type="button" className="bl ad" aria-label={`Add to ${label(f!)}`} title={`Add to ${label(f!)}`} onClick={() => m.add(false, f!.id)}><Ic name="Plus" size={16} sw={2} /></button>
              </div>
            ))}
            {all.length < 2 && <p>Every folder becomes a courtyard here.</p>}
          </div>
          <div className="nw"><button type="button" onClick={() => m.add(false, null)}><Ic name="Plus" size={16} sw={2} />Item</button><button type="button" onClick={() => m.add(true, null)}><Ic name="Plus" size={16} sw={2} />Courtyard</button></div>
        </div>
      </div>
      <aside data-ground="" data-scroll="">
        <Cast />
        {n ? (
          <>
            <Name m={m} /><Todo m={m} />
            {n.children ? <p>A courtyard with {n.children.length || "nothing"} inside.</p> : <><div className="op kd" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(t) => <span {...choice(n.action?.type === t.type)}><Ic name={t.icon} size={20} /></span>}</Kinds></div><p>{KINDS.find((t) => t.type === n.action?.type)?.long ?? does(n)}</p><Target m={m} /></>}
            <div className="ico" role="group" aria-label="Icon"><Icons m={m} /></div>
            <div className="ac"><Acts m={m} /></div>
          </>
        ) : <p>Choose something in the model.</p>}
      </aside>
      {drag.ghost}
    </div>
  );
}

function Light({ o, go }: { o: Options; go: (p: Place) => void }) {
  const rest = useDial<HTMLDivElement>(o.dwell, o.setDwell, { min: 0, max: 1000, step: 10, label: "Rest time", text: `${o.dwell} ms`, by: "along" }), size = useDial<HTMLDivElement>(o.size, o.setSize, { min: 40, max: 150, step: 5, label: "Size", text: `${o.size}%`, by: "up" }), hold = useDial<HTMLDivElement>(o.holdMs, o.setHoldMs, { min: 100, max: 1500, step: 50, label: "How long to hold", text: `${o.holdMs} ms`, by: "along" }), night = o.mode === "dark";
  const post = (k: number, off = false) => <><i className="sd" style={{ width: `${k * 100}%` }} /><i className="po" {...up(off ? 0.1 : 0.5)} data-round="" /><i className="tip" style={{ left: `${k * 100}%` }} /></>;
  return (
    <div className="floor" data-scroll="" data-ground="">
      <Cast />
      <div className="gr">
        <section className="a"><h2>{o.rest ? `Rest for ${o.dwell} ms` : "Click to open"}</h2><div className={"post" + (o.rest ? "" : " off")} {...rest}>{post(o.dwell / 1000, !o.rest)}</div><p>{o.rest ? "Drag the end of the shadow. The longer it is, the longer you rest." : "Resting only shows what something is."}</p><Choice name="Choose by" value={o.rest} options={REST} set={o.setRest} attrs={choice} /></section>
        <section className="b"><h2>{night ? "Evening" : "Morning"}</h2><button type="button" className="sky" aria-label={night ? "Dark. Change to light" : "Light. Change to dark"} onClick={() => o.setMode(night ? "light" : "dark")}><i className="su2" /></button><p>Click the sun to let it {night ? "rise" : "set"}.</p></section>
        <section className="c"><h2>Size {o.size}%</h2><div className="szb" {...size}><i style={{ width: o.size, height: o.size }} {...up(1.6)} data-round="" /></div><p>Pull up to let it grow.</p></section>
        <section className="d"><h2>Opens with</h2><button type="button" className="ks" onClick={o.record} title="Change the shortcut">{o.recording ? <em>press the new keys</em> : o.keys.length ? o.keys.map((k, i) => <kbd key={i} {...up(1)}>{k}</kbd>) : <Keys o={o} ask="" />}</button><Choice name="Mouse button" value={o.mouse} options={KEYS} set={o.setMouse} attrs={choice} /><Choice name="Press or hold" value={o.hold} options={HOLD} set={o.setHold} attrs={choice} />{o.hold && <><div className="post thin" {...hold}>{post((o.holdMs - 100) / 1400)}</div><p>Hold for {o.holdMs} ms.</p></>}</section>
        <section className="e"><h2>In a folder</h2><Choice name="In a folder" value={o.enter} options={ENTER} set={o.setEnter} attrs={choice} /><Every o={o} go={go} /></section>
        <section className="f"><h2>What stands up is on</h2><div className="fl">{SWITCHES.map((s) => <button type="button" key={s.key} role="switch" aria-checked={o.flags[s.key]} onClick={() => o.flip(s.key)} {...up(o.flags[s.key] ? 1.3 : 0)}>{s.text}</button>)}</div></section>
      </div>
    </div>
  );
}

export function UmbraRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), ref = useLight(o.flags.animation), door = (p: Place, text: string, on = place === p) => <button type="button" aria-pressed={on} onClick={() => go(p)}>{text}</button>;
  return (
    <div className="rm ur" ref={ref}>
      <header><h1>{r.name}</h1>{door("menu", "The model")}{door("options", "Light and time", place === "options" || place === "full")}{door("looks", "Looks")}{door("file", "File")}<i />{r.help}<Saving r={r} /></header>
      {place === "menu" ? <Model m={m} /> : place === "options" ? <Light o={o} go={go} /> : <Plain r={r} place={place} />}
      <MoreSheet m={m} />
    </div>
  );
}
