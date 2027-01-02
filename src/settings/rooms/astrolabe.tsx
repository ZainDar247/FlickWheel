/** Astrolabe: one screen. The whole menu is a star map, every folder its own constellation, and the options are dials below it. */
import { arc, cut, f1, lerp, pol, rnd, TAU } from "../../looks/kit";
import { does, Ic, Icons, item, Keys, Kinds, label, MICE, MoreSheet, Name, Plain, plural, Saving, Sym, SWITCHES, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, type Menu, type Options, type Place, type RoomProps } from "./kit";
import { needsTarget } from "../../lib/checks";
import { pathTo } from "../../lib/treeOps";
import { apart, orbit, unfold } from "./starmap";

const DUST = Array.from({ length: 150 }, (_, i) => ({ x: (rnd(i) - 0.5) * 980, y: (rnd(i + 500) - 0.5) * 620, r: 0.5 + rnd(i + 90), o: 0.2 + rnd(i + 30) * 0.5 }));
const spark = (r: number) => `M0 ${f1(-r)}L${f1(r * 0.28)} ${f1(-r * 0.28)}L${f1(r)} 0L${f1(r * 0.28)} ${f1(r * 0.28)}L0 ${f1(r)}L${f1(-r * 0.28)} ${f1(r * 0.28)}L${f1(-r)} 0L${f1(-r * 0.28)} ${f1(-r * 0.28)}Z`;

function Sky({ m }: { m: Menu }) {
  const n = m.node, way = new Set(n ? [...pathTo(m.menu, n.id), n.id] : []), stars = unfold(m.menu, way), ring = stars.filter((s) => s.d === 1);
  const w = Math.max(300, ...stars.map((s) => Math.abs(s.x))) + 112, h = Math.max(190, ...stars.map((s) => Math.abs(s.y))) + 34;
  return (
    <svg className="sky" viewBox={`${f1(-w)} ${f1(-h)} ${f1(w * 2)} ${f1(h * 2)}`} role="group" aria-label="Your menu">
      <g className="dst">{DUST.map((d, i) => <circle key={i} cx={f1(d.x)} cy={f1(d.y)} r={f1(d.r)} opacity={f1(d.o)} />)}</g>
      <g className="orb2">{[1, 2, 3].map((d) => orbit(m.menu, d)).map((r) => <ellipse key={r} rx={f1(r * 1.42)} ry={f1(r * 0.94)} />)}</g>
      <g className="lns">{ring.length > 2 && <path className="rg" d={`M${ring.map((s) => `${f1(s.x)} ${f1(s.y)}`).join("L")}Z`} />}{stars.map((s) => s.par && <path key={s.n.id} className={way.has(s.n.id) ? "way" : ""} d={`M${f1(s.par.x)} ${f1(s.par.y)}L${f1(s.x)} ${f1(s.y)}`} />)}</g>
      <g className="sun" data-drop="root" data-axis="into"><circle r="26" /><text textAnchor="middle" y="5">Ring</text></g>
      {stars.map((s) => {
        const x = s.n, full = ring.length > 9, low = full && s.d === 1 && ring.indexOf(s) % 2 ? 17 : 0, kids = way.has(x.id) && !!x.children?.length, right = kids ? s.x < 0 : s.x >= 0, side = Math.abs(s.x) > 78 * s.d, above = kids ? s.y >= 0 : s.y < 0, r = s.d === 1 ? 14 : 10.5;
        return (
          <g key={x.id} {...item(m, x, "x")} className={"sta" + (x === n ? " on" : "") + (x.children ? " fo" : "")} tabIndex={0} role="button" aria-label={label(x)} transform={`translate(${f1(s.x)} ${f1(s.y)})`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); m.pick(x.id); } }}>
            <circle r="17" className="ht2" />{x === n && <circle r={r + 4} className="sel" />}{x.children ? <path className="cr2" d={spark(r)} /> : <circle r={s.d === 1 ? 5 : 3.6} style={x.color ? { fill: x.color } : undefined} />}
            <text x={side ? (right ? 1 : -1) * (x.children ? 21 : 14) : 0} y={side ? 5 : above ? -19 - low : 30 + low} textAnchor={side ? (right ? "start" : "end") : "middle"} style={{ fontSize: s.d === 1 ? 16 : 13.5 }}>{cut(label(x), side ? 130 : Math.min(130, (low || (full && s.d === 1) ? 2 : 1) * orbit(m.menu, s.d) * 1.42 * apart(s.d, s.par?.n.children?.length ?? ring.length) - (x.children ? 26 : 12)), "400 16px Marcellus")}{x.children && !kids && <tspan className="cnt" dx="6">{x.children.length}</tspan>}</text>
          </g>
        );
      })}
    </svg>
  );
}
function Plate({ m }: { m: Menu }) {
  const n = m.node;
  return (
    <aside className="pla" data-scroll="" key={n?.id ?? ""}>
      {n ? (
        <>
          <div className="med"><Sym n={n} size={30} sw={1.5} /></div><Name m={m} /><Todo m={m} />
          {n.children ? <><p>A constellation of {plural(n.children.length, "star")}.</p><button type="button" className="ad2" onClick={() => m.add(false, n.id)}>Add a star to it</button></>
            : <><div className="kds" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <Ic name={k.icon} sw={1.6} />}</Kinds></div>{needsTarget(n) && <div className="tg">{does(n)}<Target m={m} /></div>}</>}
          <div className="icos" role="group" aria-label="Icon"><Icons m={m} size={18} /></div>
          <div className="ac"><button type="button" title="One place earlier" onClick={() => m.move(-1)}><Ic name="RotateCcw" size={15} sw={2} />Back</button><button type="button" title="One place later" onClick={() => m.move(1)}>On<Ic name="RotateCw" size={15} sw={2} /></button><button type="button" onClick={m.copy}>Copy</button>{m.parent && <button type="button" onClick={m.out}>Move out</button>}<button type="button" onClick={m.remove}>Delete</button><button type="button" onClick={() => m.setMore(true)}>All options</button></div>
        </>
      ) : <p>Choose a star to read its plate.</p>}
    </aside>
  );
}

const A0 = -2.05, A1 = 2.05;
function Gauge({ name, value, set, min, max, step, text }: { name: string; value: number; set: (v: number) => void; min: number; max: number; step: number; text: string }) {
  const d = useDial<SVGSVGElement>(value, set, { min, max, step, label: name, text, from: A0, to: A1 }), a = lerp(A0, A1, (value - min) / (max - min)), p = (r: number, q: number) => pol(r, q).map(f1).join(" ");
  return <svg viewBox="-62 -62 124 124" {...d}><circle r="58" className="brs" /><circle r="50" className="fac" />{Array.from({ length: 21 }, (_, i) => <path key={i} className="tk2" d={`M${p(46, lerp(A0, A1, i / 20))}L${p(i % 5 ? 42 : 37, lerp(A0, A1, i / 20))}`} />)}<path className="arc2" d={arc(46, A0, Math.max(A0 + 0.01, a))} /><path className="hnd2" transform={`rotate(${f1((a * 360) / TAU)})`} d="M-3 8L0 -38L3 8Z" /><circle r="5" className="hnd2" /><text textAnchor="middle" y="37">{text}</text></svg>;
}
function Instruments({ o, go }: { o: Options; go: (p: Place) => void }) {
  const night = o.mode === "dark", peg = (on: boolean, text: string, click: () => void) => <button type="button" key={text} className="peg" role="switch" aria-checked={on} onClick={click}><svg viewBox="-13 -13 26 26" aria-hidden="true"><circle r="11.5" /><path d={spark(8)} /></svg><span>{text}</span></button>;
  return (
    <div className="ins">
      <div className="eng">
        <small>Call it with</small><button type="button" onClick={o.record}><Keys o={o} ask="Press the new keys" /></button>
        <div>{MICE.map(([v, l]) => <button type="button" key={v} aria-pressed={o.mouse === v} onClick={() => o.setMouse(v)}>{v ? `+ ${l.toLowerCase()}` : "keys"}</button>)}</div>
        <div><button type="button" aria-pressed={!o.hold} onClick={() => o.setHold(false)}>one press</button><button type="button" aria-pressed={o.hold} onClick={() => o.setHold(true)}>hold</button><button type="button" onClick={() => go("full")}>{o.others > 0 ? `${o.others} more…` : "more…"}</button></div>
      </div>
      {o.hold && <figure><Gauge name="How long to hold" value={o.holdMs} set={o.setHoldMs} min={100} max={1500} step={50} text={`${o.holdMs} ms`} /><figcaption>Hold</figcaption></figure>}
      <figure className={o.rest ? "" : "off"}><Gauge name="Rest time" value={o.dwell} set={o.setDwell} min={0} max={1000} step={10} text={o.rest ? `${o.dwell} ms` : "click"} /><figcaption><button type="button" onClick={() => o.setRest(!o.rest)}>{o.rest ? "Rest to open" : "Click to open"}</button></figcaption></figure>
      <figure><Gauge name="Size" value={o.size} set={o.setSize} min={40} max={150} step={5} text={`${o.size}%`} /><figcaption>Size</figcaption></figure>
      <figure>
        <button type="button" className="mn2" aria-label={night ? "Night. Change to day" : "Day. Change to night"} onClick={() => o.setMode(night ? "light" : "dark")}>
          <svg viewBox="-62 -62 124 124" aria-hidden="true"><clipPath id="moon-window"><path d="M-46 6A46 46 0 0 1 46 6Q46 16 34 14A13 13 0 0 0 12 12Q0 20 -12 12A13 13 0 0 0 -34 14Q-46 16 -46 6Z" /></clipPath><circle r="58" className="brs" /><circle r="50" className="fac" /><g clipPath="url(#moon-window)"><rect x="-50" y="-50" width="100" height="70" className={night ? "ngt" : "dy"} /><g className="trn" style={{ transform: `rotate(${night ? 0 : 180}deg)` }}><circle cy="-22" r="15" className="moo" /><circle cy="22" r="15" className="suu" /></g></g></svg>
        </button><figcaption>{night ? "Night" : "Day"}</figcaption>
      </figure>
      <div className="pegs">{SWITCHES.map((s) => peg(o.flags[s.key], s.text, () => o.flip(s.key)))}{peg(o.enter === "pointer", "Pointer returns to the centre", () => o.setEnter(o.enter === "pointer" ? "none" : "pointer"))}{peg(o.enter === "ring", "Ring follows the pointer", () => o.setEnter(o.enter === "ring" ? "pointer" : "ring"))}{o.problem && <small>{o.problem}</small>}</div>
    </div>
  );
}

export function AstrolabeRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), drag = useDrag(m), plain = place === "looks" || place === "file" || place === "full";
  return (
    <div className="rm ar" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <header><h1>{r.name}</h1>{plain ? <button type="button" onClick={() => go("menu")}><Ic name="ArrowLeft" size={16} sw={2} />Back to the sky</button> : <><button type="button" onClick={() => m.add(false, null)}><Ic name="Plus" size={15} sw={2} />Star</button><button type="button" onClick={() => m.add(true, null)}><Ic name="Plus" size={15} sw={2} />Constellation</button></>}
        <i /><button type="button" aria-pressed={place === "looks"} onClick={() => go("looks")}>Looks</button><button type="button" aria-pressed={place === "file"} onClick={() => go("file")}>File</button>{r.help}<Saving r={r} /></header>
      {plain ? <Plain r={r} place={place} /> : <><div className="map"><Sky m={m} /><Plate m={m} /></div><Instruments o={o} go={go} /></>}
      {drag.ghost}<MoreSheet m={m} />
    </div>
  );
}
