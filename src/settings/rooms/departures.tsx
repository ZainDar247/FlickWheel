/** Departures: the menu is a departures board, choosing something prints its ticket, and the options are the station's clock and signals. */
import { useEffect, useRef, useState } from "react";
import { f1, pol, TAU } from "../../looks/kit";
import { box, does, Ic, Icons, item, Keys, Kinds, label, MICE, MoreSheet, Name, part, Plain, plural, Saving, Sym, SWITCHES, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, type Menu, type Options, type Place, type RoomProps } from "./kit";
import { needsTarget } from "../../lib/checks";
import { missing } from "../../lib/checks";

const COLS = 13;
/** Letters on flaps. Only the ones that change turn over. */
function Flap({ text, big = false, row = 0 }: { text: string; big?: boolean; row?: number }) {
  let l = [...text.toLocaleUpperCase()];
  if (l.length > COLS) l = [...l.slice(0, COLS - 1), "…"];
  return <span className={big ? "fl big" : "fl"} aria-label={text}>{Array.from({ length: COLS }, (_, i) => <i key={`${i}${l[i] ?? ""}`} aria-hidden="true" style={{ animationDelay: `${Math.min(300, i * 9 + row * 16)}ms` }}>{l[i] === " " ? "" : l[i]}</i>)}</span>;
}
function Clock() {
  const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }), [t, set] = useState(now);
  useEffect(() => { const i = setInterval(() => set(now()), 5000); return () => clearInterval(i); }, []);
  return <span className="ck">{t}</span>;
}

function Board({ m }: { m: Menu }) {
  const drag = useDrag(m), { node: n, here, level } = m, list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.querySelector(".tr.on")?.scrollIntoView({ block: "nearest" }); }, [m.sel, level.length]);
  return (
    <div className="hall" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <section className="bd">
        <div className="bh">{here && <button type="button" className="bk" onClick={m.up} {...box(m.path[m.path.length - 2] ?? null)}><Ic name="ArrowLeft" sw={2.4} />Back</button>}<Flap text={here ? label(here) : "Departures"} big /><b /><Clock /></div>
        <div className="cols" aria-hidden="true"><span>Gate</span><span /><span>To</span><span>What it does</span><span>Remarks</span></div>
        <div className="rows" data-scroll="" ref={list} key={here?.id ?? "ring"} {...box(here)}>
          {level.map((x, i) => (
            <button type="button" key={x.id} {...item(m, x)} className={"tr" + (x === n ? " on" : "")} onDoubleClick={() => x.children && m.into(x.id)}>
              <span className="g">{i + 1}</span><Sym n={x} size={22} /><Flap text={label(x)} row={i} />
              <span className="ds">{x.children?.length ? "via " + x.children.slice(0, 3).map(label).join(", ") + (x.children.length > 3 ? " …" : "") : x.children ? "No trains yet" : does(x)}</span>
              <span className={"st" + (missing(x) ? " late" : "")}>{x.children ? "Connections" : missing(x) ? "Not finished" : "On time"}</span>
            </button>
          ))}
          {!level.length && <p className="no">No departures yet.</p>}
        </div>
        <div className="bf"><button type="button" onClick={() => m.add(false)}><Ic name="Plus" size={16} sw={2.4} />New departure</button><button type="button" onClick={() => m.add(true)}><Ic name="Plus" size={16} sw={2.4} />New connection</button><small>Drag a row to another gate, or onto a connection</small></div>
      </section>
      {n ? (
        <aside className="pass" key={n.id} data-scroll="">
          <div className="tk">
            <div className="hd"><span>Ticket</span><Sym n={n} size={24} sw={2} /></div>
            <label className="f">To<Name m={m} /></label><Todo m={m} />
            {n.children ? <><p>Change here for {plural(n.children.length, "connection")}.</p>{n !== here && <button type="button" className="go" onClick={() => m.into(n.id)}>Show connections<Ic name="ArrowRight" sw={2.2} /></button>}</>
              : <><div className="ln" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <><Ic name={k.icon} sw={2} /><small>{k.short}</small></>}</Kinds></div>{needsTarget(n) && <div className="f">Opens<Target m={m} /></div>}</>}
            <div className="icos" role="group" aria-label="Icon"><Icons m={m} size={17} /></div>
          </div>
          <div className="stub">
            <div className="gate"><button type="button" aria-label="One gate earlier" onClick={() => m.move(-1)}><Ic name="ChevronUp" sw={2.6} /></button><div><small>Gate</small><strong>{m.siblings.indexOf(n) + 1}</strong></div><button type="button" aria-label="One gate later" onClick={() => m.move(1)}><Ic name="ChevronDown" sw={2.6} /></button></div>
            <div className="sa"><button type="button" onClick={() => m.setMore(true)}>All options</button><button type="button" onClick={m.copy}>Print a copy</button>{m.parent && <button type="button" onClick={m.out}>Move out of {label(m.parent)}</button>}<button type="button" onClick={m.remove}>Delete</button></div>
          </div>
        </aside>
      ) : <aside className="pass none"><p>Choose a departure to get its ticket.</p></aside>}
      {drag.ghost}
    </div>
  );
}

function Station({ o, go }: { o: Options; go: (p: Place) => void }) {
  const clock = useDial<SVGSVGElement>(o.dwell, o.setDwell, { min: 0, max: 1000, step: 10, label: "Rest time", text: `${o.dwell} ms` }), train = useDial<HTMLDivElement>(o.size, o.setSize, { min: 40, max: 150, step: 5, label: "Size", text: `${o.size}%`, by: "along" }), hold = useDial<HTMLDivElement>(o.holdMs, o.setHoldMs, { min: 100, max: 1500, step: 50, label: "How long to hold", text: `${o.holdMs} ms`, by: "along" });
  const a = (o.dwell / 1000) * TAU, tip = pol(104, a), end = pol(-26, a), choice = (on: boolean, text: string, click: () => void) => <button type="button" key={text} aria-pressed={on} onClick={click}>{text}</button>;
  const signal = (on: boolean, text: string, click: () => void) => <button type="button" key={text} className="sig" role="switch" aria-checked={on} onClick={click}><span><i /><i /></span>{text}</button>;
  return (
    <div className="ctl" data-scroll="">
      <section className="clk">
        <svg viewBox="-150 -150 300 300" className={o.rest ? "" : "off"} {...clock}><circle r="146" className="c0" /><circle r="134" className="c1" />{Array.from({ length: 60 }, (_, i) => <path key={i} className={i % 5 ? "t1" : "t5"} d={`M${pol(i % 5 ? 120 : 102, (TAU * i) / 60).map(f1).join(" ")}L${pol(128, (TAU * i) / 60).map(f1).join(" ")}`} />)}<path className="sec" d={`M${end.map(f1).join(" ")}L${tip.map(f1).join(" ")}`} /><circle className="dot" cx={f1(tip[0])} cy={f1(tip[1])} r="14" /><circle r="6" className="dot" /></svg>
        <div><h2>{o.rest ? `Opens after ${o.dwell} ms` : "Opens when you click"}</h2><p>{o.rest ? "Turn the red hand. That is how long you rest on a gate before it opens." : "Resting only shows where a gate goes."}</p><div className="op">{choice(o.rest, "Resting", () => o.setRest(true))}{choice(!o.rest, "Clicking", () => o.setRest(false))}</div></div>
      </section>
      <section className="pan"><h2>Call the board</h2><button type="button" className="kys" onClick={o.record}><Keys o={o} ask="Press the new keys" /></button><div className="op">{MICE.map(([v, l]) => choice(o.mouse === v, v ? `+ ${l}` : "Keys only", () => o.setMouse(v)))}</div><div className="op">{choice(!o.hold, "One press", () => o.setHold(false))}{choice(o.hold, "Press and hold", () => o.setHold(true))}</div>
        {o.hold && <div className="plat thin" {...hold}><div style={{ width: `${part(o.holdMs, 100, 1500) * 100}%` }} /><span>{o.holdMs} ms</span></div>}
        <button type="button" className="all" onClick={() => go("full")}>{o.others > 0 ? `${plural(o.others, "more trigger")}: show` : "Show"} every option</button></section>
      <section className="pan"><h2>Signals</h2><div className="sgs">{SWITCHES.map((s) => signal(o.flags[s.key], s.text, () => o.flip(s.key)))}{signal(o.enter === "pointer", "Pointer returns to the middle in folders", () => o.setEnter(o.enter === "pointer" ? "none" : "pointer"))}{signal(o.enter === "ring", "Board comes to the pointer in folders", () => o.setEnter(o.enter === "ring" ? "pointer" : "ring"))}</div>{o.problem && <p>{o.problem}</p>}</section>
      <section className="pan"><h2>Signs</h2><div className="op">{choice(o.mode === "light", "Day", () => o.setMode("light"))}{choice(o.mode === "dark", "Night", () => o.setMode("dark"))}</div><div className="plat" {...train}><div style={{ width: `${part(o.size, 40, 150) * 100}%` }} /><span>{o.size}%</span></div><p>Size of the ring on your screen. Drag the train along the platform.</p></section>
    </div>
  );
}

export function DeparturesRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), sign = (p: Place, icon: string, text: string, on = place === p) => <button type="button" aria-pressed={on} onClick={() => go(p)}><Ic name={icon} size={20} sw={2} />{text}</button>;
  return (
    <div className="rm dr">
      <header><h1>{r.name}</h1><nav>{sign("menu", "TrainFront", "Departures")}{sign("options", "Clock", "Station control", place === "options" || place === "full")}{sign("looks", "Eye", "Looks")}{sign("file", "FileText", "File")}</nav><b />{r.help}<Saving r={r} /></header>
      {place === "menu" ? <Board m={m} /> : place === "options" ? <Station o={o} go={go} /> : <Plain r={r} place={place} />}
      <MoreSheet m={m} />
    </div>
  );
}
