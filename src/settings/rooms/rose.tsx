/** Rose: the menu is a building. The ring is the rose window, every folder is a tall window below it, and the options are a bell, a candle and the sky. */
import type { NodeT } from "../../lib/types";
import { clamp, cut, f1, pol, TAU } from "../../looks/kit";
import { GLASS, glassOf } from "../../looks/palette";
import { box, does, Ic, Icons, item, Keys, Kinds, label, MICE, MoreSheet, Name, part, Plain, plural, Saving, SvgSym, Sym, SWITCHES, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, type Menu, type Options, type Place, type RoomProps } from "./kit";

const at = (r: number, a: number) => pol(r, a).map(f1).join(" ");
const glass = (m: Menu, n: NodeT, on: boolean, day: boolean) => { const g = n.color && CSS.supports("color", n.color) ? n.color : glassOf(m.menu, n.id); return on ? `oklch(from ${g} .83 c h)` : day ? `oklch(from ${g} .68 calc(c * .6) h)` : `oklch(from ${g} .37 calc(c * .72) h)`; };

function RoseWindow({ m, day }: { m: Menu; day: boolean }) {
  const n = m.menu.length, k = Math.max(3, n), R0 = 48, R1 = 148, half = (Math.PI / k) * 0.93, rs = R1 / (Math.cos(half) + Math.sin(half)), c = f1(rs * Math.sin(half)), names = k < 11;
  return (
    <svg className="rs" viewBox="-172 -172 344 344" role="group" aria-label="The ring">
      <circle r="168" className="sto" /><circle r="157" className="gr" {...box(null)} />
      {m.menu.map((x, i) => {
        const a = (TAU * i) / k, on = x === m.node, P = (r: number, d: number) => at(r, a + d * half);
        return (
          <g key={x.id} {...item(m, x, "x")} className={"pa" + (on ? " on" : "")} tabIndex={0} role="button" aria-label={label(x)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); m.pick(x.id); } }}>
            <path className="gl" fill={glass(m, x, on, day)} d={`M${P(R0, -0.85)}L${P(rs, -1)}A${c} ${c} 0 0 1 ${P(rs, 1)}L${P(R0, 0.85)}A${R0} ${R0} 0 0 0 ${P(R0, -0.85)}Z`} />
            <path className="cm" d={`M${P(R0, 0)}L${P(R1 - 2, 0)}M${P(86, -1)}L${P(78, 0)}L${P(90, 1)}M${P(128, -1)}L${P(134, 0)}L${P(126, 1)}`} />
            <g className="ma" transform={`translate(${at(108, a)})`}><g transform={`translate(0 ${names ? -8 : 0})`}><SvgSym n={x} size={k > 18 ? 13 : 21} sw={2} /></g>{names && <text textAnchor="middle" y="17">{cut(label(x), clamp(2 * 108 * Math.sin(half) - 8, 40, 78), "500 14px Grenze")}</text>}</g>
          </g>
        );
      })}
      <circle r="43" className="hub" /><text className="ht" textAnchor="middle" y="-1">The ring</text><text className="hs" textAnchor="middle" y="15">{plural(n, "pane")}</text>
    </svg>
  );
}
function folders(menu: NodeT[], parent: NodeT | null = null): { f: NodeT; parent: NodeT | null }[] { return menu.flatMap((n) => (n.children ? [{ f: n, parent }, ...folders(n.children, n)] : [])); }

function Wall({ m, o }: { m: Menu; o: Options }) {
  const drag = useDrag(m), day = o.mode === "light", n = m.node, all = folders(m.menu);
  return (
    <div className="wall" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <div className="front" data-scroll="">
        <div className="crown"><RoseWindow m={m} day={day} /><div className="sd"><button type="button" onClick={() => m.add(false, null)}><Ic name="Plus" size={16} />Pane</button><button type="button" onClick={() => m.add(true, null)}><Ic name="Plus" size={16} />Window</button></div></div>
        <div className="lans">
          {all.map(({ f, parent }) => (
            <div key={f.id} className={"lan" + (f === n ? " on" : "")} {...box(f)}>
              <button type="button" className="tip" aria-label={label(f)} onClick={() => m.pick(f.id)}><Sym n={f} size={20} /></button>
              <div className="panes">
                {f.children!.map((x) => <button type="button" key={x.id} {...item(m, x)} className={"pn" + (x === n ? " on" : "")} style={{ background: glass(m, x, x === n, day) }}><Sym n={x} size={16} sw={2} /><span>{label(x)}</span>{x.children && <sup>+</sup>}</button>)}
                {!f.children!.length && <p>No glass yet</p>}
                <button type="button" className="pl" aria-label={`Add to ${label(f)}`} title={`Add to ${label(f)}`} onClick={() => m.add(false, f.id)}><Ic name="Plus" size={15} sw={2.4} /></button>
              </div>
              <button type="button" className="nm" onClick={() => m.pick(f.id)}>{parent && <small>{label(parent)}</small>}{label(f)}</button>
            </div>
          ))}
          {!all.length && <p className="none">Every folder becomes a window here.</p>}
        </div>
      </div>
      <aside className="bench" data-scroll="">
        {n ? (
          <>
            <svg className="shard" viewBox="0 0 100 78" key={n.id} aria-hidden="true"><path className="gl" fill={glass(m, n, true, day)} d="M6 30L34 4L78 10L96 44L70 74L22 68Z" /><path className="cm" d="M34 4L44 40L96 44M44 40L22 68M44 40L70 74" /><g transform="translate(50 39)"><SvgSym n={n} size={32} sw={2} /></g></svg>
            <label className="fl">Name<Name m={m} /></label><Todo m={m} />
            {n.children ? <p>{n.children.length ? `A window of its own with ${plural(n.children.length, "pane")}.` : "A new window. Drop panes into it, or add one."}</p>
              : <><div className="kds" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <Ic name={k.icon} />}</Kinds></div>{n.action?.type !== "settings" && <div className="fl">{does(n)}<Target m={m} /></div>}</>}
            <div className="pal" role="group" aria-label="Glass">{GLASS.map(([h, c], i) => { const hex = HEX[i]; return <button type="button" key={i} aria-label={`Glass ${i + 1}`} aria-pressed={n.color === hex} style={{ background: `linear-gradient(135deg, oklch(.84 ${c} ${h}) 48%, oklch(.66 ${c} ${h}) 52%)` }} onClick={() => m.patch({ color: n.color === hex ? undefined : hex })} />; })}</div>
            <div className="icos" role="group" aria-label="Icon"><Icons m={m} size={18} /></div>
            <div className="ac"><button type="button" onClick={() => m.move(-1)}>Earlier</button><button type="button" onClick={() => m.move(1)}>Later</button><button type="button" onClick={m.copy}>Copy</button>{m.parent && <button type="button" onClick={m.out}>Move out</button>}<button type="button" onClick={m.remove}>Delete</button><button type="button" onClick={() => m.setMore(true)}>All options</button></div>
          </>
        ) : <p>Choose a pane to work on it.</p>}
      </aside>
      {drag.ghost}
    </div>
  );
}
/** The glasses as colours that config.json can hold. */
const HEX = ["#f2807c", "#5fb4f0", "#82c48b", "#e0a33d", "#c594ee", "#45c3cf", "#f08a55", "#a2a3f8", "#a3bd62", "#f08098", "#3fbde6", "#c9b04a"];

const Flame = ({ big = false }) => <><path className="fl2" d={big ? "M0 -50C11 -32 10 -20 0 -15C-10 -20 -11 -32 0 -50Z" : "M0 -48C9 -34 8 -26 0 -22C-8 -26 -9 -34 0 -48Z"} /><path className="fl1" d={big ? "M0 -38C6 -29 5 -20 0 -17C-5 -20 -6 -29 0 -38Z" : "M0 -38C5 -31 4 -25 0 -23C-4 -25 -5 -31 0 -38Z"} /></>;
const Candle = ({ on, text, flip }: { on: boolean; text: string; flip: () => void }) => <button type="button" className="vot" role="switch" aria-checked={on} onClick={flip}><svg viewBox="-20 -52 40 92" aria-hidden="true">{on && <Flame />}<path className="wk" d="M0 -22V-14" /><path className="wx" d="M-11 -14H11V34H-11Z" /><path className="cu" d="M-16 18H16L12 38H-12Z" /></svg><span>{text}</span></button>;

function Chapel({ o, go }: { o: Options; go: (p: Place) => void }) {
  const candle = useDial<HTMLDivElement>(o.dwell, o.setDwell, { min: 0, max: 1000, step: 10, label: "Rest time", text: `${o.dwell} ms`, by: "up" }), size = useDial<SVGSVGElement>(o.size, o.setSize, { min: 40, max: 150, step: 5, label: "Window size", text: `${o.size}%`, by: "up" }), day = o.mode === "light";
  const hold = useDial<HTMLDivElement>(o.holdMs, o.setHoldMs, { min: 100, max: 1500, step: 50, label: "How long to hold", text: `${o.holdMs} ms`, by: "along" });
  const choice = (on: boolean, text: string, click: () => void) => <button type="button" key={text} aria-pressed={on} onClick={click}>{text}</button>;
  return (
    <div className="chapel" data-scroll="">
      <section className="arch">
        <h2>The bell</h2>
        <svg viewBox="-60 -66 120 132" className={"bell" + (o.recording ? " ring" : "")} aria-hidden="true"><path d="M0 -58V-46" className="wk" /><path className="bb" d="M-11 -46H11C30 -32 27 6 42 24H-42C-27 6 -30 -32 -11 -46Z" /><path className="bl" d="M-36 14H36" /><circle cy="33" r="8" className="bb" /></svg>
        <p>Ring it with</p><button type="button" className="rope" onClick={o.record}><Keys o={o} ask="Press the new keys" /></button>
        <div className="op m">{MICE.map(([v, l]) => choice(o.mouse === v, v ? l : "Keys only", () => o.setMouse(v)))}</div>
        <div className="op">{choice(!o.hold, "One press", () => o.setHold(false))}{choice(o.hold, "Press and hold", () => o.setHold(true))}</div>
        {o.hold && <div className="wax" {...hold}><i style={{ width: `${part(o.holdMs, 100, 1500) * 100}%` }} /><span>{o.holdMs} ms</span></div>}
      </section>
      <section className="arch">
        <h2>The candle</h2>
        <p>{o.rest ? <>Rest on a pane for <b>{o.dwell} ms</b> and it opens. Pull the candle longer or shorter.</> : "A pane opens when you click it. The candle is out."}</p>
        <div className={"cbox" + (o.rest ? "" : " out")} {...candle}><div className="can" style={{ height: 24 + (o.dwell / 1000) * 190 }}><svg viewBox="-20 -52 40 56" aria-hidden="true">{o.rest && <Flame big />}<path className="wk" d="M0 -16V4" /></svg></div></div>
        <div className="op">{choice(o.rest, "Resting", () => o.setRest(true))}{choice(!o.rest, "Clicking", () => o.setRest(false))}</div>
      </section>
      <section className="arch">
        <h2>The sky</h2>
        <button type="button" className="sky" aria-label={day ? "Day. Change to night" : "Night. Change to day"} onClick={() => o.setMode(day ? "dark" : "light")}>
          <svg viewBox="-90 -94 180 104" aria-hidden="true"><path className="pth" d="M-74 6A74 74 0 0 1 74 6" /><g transform={`rotate(${day ? 38 : -38})`}><g transform="translate(0 -68)">{day ? <><circle r="15" className="su" />{Array.from({ length: 8 }, (_, i) => <path key={i} className="sr2" d={`M${at(19, (TAU * i) / 8)}L${at(25, (TAU * i) / 8)}`} />)}</> : <path className="mo" d="M6 -14A15 15 0 1 0 14 8A12 12 0 0 1 6 -14Z" />}</g></g></svg>
          <span>{day ? "Day" : "Night"}</span>
        </button>
        <p>Window size <b>{o.size}%</b></p>
        <svg className="szr" viewBox="-80 -80 160 160" {...size}><circle r="76" className="pth" /><g transform={`scale(${f1(o.size / 150)})`}>{Array.from({ length: 8 }, (_, i) => <ellipse key={i} rx="17" ry="29" transform={`rotate(${i * 45}) translate(0 -44)`} fill={`oklch(.72 ${GLASS[i][1]} ${GLASS[i][0]})`} />)}<circle r="14" className="hub" /></g></svg>
        <p className="sm">Pull up for larger</p>
      </section>
      <div className="vots">{SWITCHES.map((s) => <Candle key={s.key} on={o.flags[s.key]} text={s.text} flip={() => o.flip(s.key)} />)}<Candle on={o.enter === "pointer"} text="Pointer back to the middle in folders" flip={() => o.setEnter(o.enter === "pointer" ? "none" : "pointer")} /><Candle on={o.enter === "ring"} text="Ring comes to the pointer in folders" flip={() => o.setEnter(o.enter === "ring" ? "pointer" : "ring")} /></div>
      <p className="ev">{o.problem ? `${o.problem} ` : ""}{o.others > 0 ? `${plural(o.others, "other trigger")} set. ` : ""}<button type="button" onClick={() => go("full")}>Every option as a list</button></p>
    </div>
  );
}

export function RoseRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), door = (p: Place, text: string, on = place === p) => <button type="button" aria-pressed={on} onClick={() => go(p)}>{text}</button>;
  return (
    <div className="rm rr">
      <header><h1>{r.name}</h1><nav>{door("menu", "The windows")}{door("options", "Bell, candle and sky", place === "options" || place === "full")}{door("looks", "Looks")}{door("file", "File")}</nav><i />{r.help}<Saving r={r} /></header>
      {place === "menu" ? <Wall m={m} o={o} /> : place === "options" ? <Chapel o={o} go={go} /> : <Plain r={r} place={place} />}
      <MoreSheet m={m} />
    </div>
  );
}
