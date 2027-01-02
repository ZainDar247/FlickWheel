/** Draft: one set of drawings. The ring is the assembly, folders are details, the parts list is the menu, and dimensions can be pulled. */
import type { NodeT } from "../../lib/types";
import { clamp, cut, f1, pol, TAU } from "../../looks/kit";
import { Acts, box, Choice, count, does, ENTER, Every, groups, HOLD, Ic, Icons, item, Keys, KEYS, Kinds, label, MoreSheet, Name, part, Plain, plural, REST, Saving, SvgSym, Sym, SWITCHES, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, useSaves, when, type Menu, type Options, type Place, type RoomProps } from "./kit";

/** A, B … Z, AA, AB … */
export const letter = (i: number): string => (i >= 26 ? letter(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const at = (r: number, a: number) => pol(r, a).map(f1).join(" ");
const press = (click: () => void) => ({ tabIndex: 0, role: "button", onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); click(); } } });

function Disc({ m, list, R, r, big }: { m: Menu; list: NodeT[]; R: number; r: number; big?: boolean }) {
  const k = Math.max(3, list.length), rr = Math.min(big ? 34 : 21, r * Math.sin(Math.PI / k) * 0.86);
  return (
    <>
      <circle r={R} className="o" /><circle r={r} className="c" /><path className="c" d={`M${-R - 9} 0H${R + 9}M0 ${-R - 9}V${R + 9}`} />
      {list.map((x, i) => {
        const a = (TAU * i) / k, n = pol(R + 17, a);
        return <g key={x.id}><g {...item(m, x, "x")} {...press(() => m.pick(x.id))} aria-label={label(x)} className={"nd2" + (x === m.node ? " on" : "")} transform={`translate(${at(r, a)})`}><circle r={f1(rr)} className="b" />{x.children && <circle r={f1(rr + 4)} className="d" />}<SvgSym n={x} size={Math.min(big ? 25 : 18, rr * 1.2)} sw={1.4} /></g>{big && <text className="bn" x={f1(n[0])} y={f1(n[1] + 4)} textAnchor="middle">{i + 1}</text>}</g>;
      })}
    </>
  );
}

function Sheet1({ m }: { m: Menu }) {
  const drag = useDrag(m), { node: n } = m, det = groups(m.menu).slice(1), cols = det.length > 3 ? 2 : 1, H = Math.max(510, 32 + Math.ceil(det.length / cols) * 176), mark = new Map(det.map((g, i) => [g.n!.id, letter(i)])), one = Math.max(3, m.menu.length);
  const rows = (l: NodeT[], no: string, d: number): React.ReactNode[] => l.flatMap((x, i) => [
    <tr key={x.id} {...item(m, x)} className={x === n ? "on" : ""}><td>{no + (i + 1)}</td><td style={{ paddingLeft: 6 + d * 14 }}><button type="button"><Sym n={x} size={15} sw={1.6} /><span>{label(x)}</span></button></td><td>{x.children ? `Detail ${mark.get(x.id)}` : x.action ? { open: "App, file", url: "Website", rdp: "Remote", run: "Command", settings: "Settings" }[x.action.type] : "Not set"}</td></tr>,
    ...(x.children ? rows(x.children, `${no}${i + 1}.`, d + 1) : []),
  ]);
  return (
    <div className="s1" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <div className="vw" data-scroll="">
        <svg className="dw" viewBox={`0 0 730 ${H}`} style={H > 620 ? { height: H } : undefined} preserveAspectRatio="xMidYMid meet" role="group" aria-label="Your menu">
          <g transform={`translate(205 ${Math.min(H / 2, 290)})`} {...box(null)}><Disc m={m} list={m.menu} R={168} r={128} big /><circle r="46" className="o" /><text textAnchor="middle" y="-2" className="t1">MAIN RING</text><text textAnchor="middle" y="15" className="t2">{plural(m.menu.length, "part")}</text></g>
          {det.map(({ n: f, list }, i) => {
            const x = cols === 1 ? 560 : 470 + (i % 2) * 168, y = 92 + Math.floor(i / cols) * 176, top = m.menu.indexOf(f!), from = top >= 0 && f === n ? pol(168, (TAU * top) / one) : null;
            return (
              <g key={f!.id}>
                {from && <path className="ld" d={`M${f1(205 + from[0])} ${f1(Math.min(H / 2, 290) + from[1])}L${x - 78} ${y}`} />}
                <g transform={`translate(${x} ${y})`} {...box(f)} className={"dt" + (f === n ? " on" : "")}>
                  <Disc m={m} list={list} R={66} r={list.length < 2 ? 30 : 41} />{!list.length && <text textAnchor="middle" y="5" className="t2 w">Empty</text>}
                  <g {...item(m, f!)} {...press(() => m.pick(f!.id))} className="ttl"><rect x="-76" y="72" width="152" height="24" /><text textAnchor="middle" y="89"><tspan className="t1">{mark.get(f!.id)}</tspan>{"  "}{cut(label(f!), 110, "15px 'Share Tech'")}</text></g>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="sd2">
        <div className="bom"><h2>Parts list</h2><div className="rw" data-scroll=""><table><tbody>{rows(m.menu, "", 0)}</tbody></table></div><div className="ad"><button type="button" onClick={() => m.add(false, n?.children ? n.id : m.parent?.id ?? null)}><Ic name="Plus" size={15} />Part</button><button type="button" onClick={() => m.add(true, null)}><Ic name="Plus" size={15} />Detail</button></div></div>
        <div className="tb">
          {n ? (
            <>
              <div><small>Title</small><Name m={m} /><Todo m={m} /></div>
              {n.children ? <div><small>Contains</small><p>{does(n)}</p></div> : <><div><small>Type</small><span className="kd" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <Ic name={k.icon} sw={1.5} />}</Kinds></span></div>{n.action?.type !== "settings" && <div><small>{does(n)}</small><Target m={m} /></div>}</>}
              <div><small>Symbol</small><span className="ico" role="group" aria-label="Icon"><Icons m={m} size={17} /></span></div>
              <div className="ac"><Acts m={m} /></div>
            </>
          ) : <div><p>Choose a part.</p></div>}
        </div>
      </div>
      {drag.ghost}
    </div>
  );
}

function Time({ value, put, min, max, step, name, off }: { value: number; put: (v: number) => void; min: number; max: number; step: number; name: string; off?: boolean }) {
  const d = useDial<HTMLDivElement>(value, put, { min, max, step, label: name, text: `${value} ms`, by: "along" }), k = part(value, min, max), w = k * 400;
  return <div className={"tm" + (off ? " off" : "")} {...d}><svg viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true"><path className="c" d="M0 118H400M0 34H400" /><path className="o" d={`M0 118H1V34H${f1(w)}V118H400`} /><path className="ha2" d={Array.from({ length: 40 }, (_, i) => i * 10).filter((x) => x < w).map((x) => { const e = Math.min(x + 42, w); return `M${x} 118L${f1(e)} ${f1(118 - (e - x) * 2)}`; }).join("")} /></svg><span className="dmx" style={{ width: `${k * 100}%` }}><b style={{ left: `${clamp(k * 50, 9, 50) / Math.max(k, 0.01)}%` }}>{value} ms</b></span></div>;
}

function Sheet2({ r, o, go }: { r: RoomProps; o: Options; go: (p: Place) => void }) {
  const size = useDial<SVGSVGElement>(o.size, o.setSize, { min: 40, max: 150, step: 5, label: "Size", text: `${o.size}%`, by: "up" }), R = 62 + o.size * 0.76, { list, problem } = useSaves(r, 7), now = JSON.stringify(r.cfg);
  return (
    <div className="s2" data-scroll="">
      <section><h2>1. Ring size</h2><svg viewBox="-190 -190 380 400" {...size}><path className="c" d="M-186 0H186M0 -186V186" /><circle r={f1(R)} className="o" /><circle r={f1(R * 0.7)} className="c" /><circle r={f1(R * 0.26)} className="o" />{Array.from({ length: 8 }, (_, i) => <circle key={i} r={f1(R * 0.2)} className="b2" transform={`translate(${at(R * 0.7, (TAU * i) / 8)})`} />)}<path className="dm" d={`M${f1(-R)} 0V190M${f1(R)} 0V190M${f1(-R)} 182H${f1(R)}`} /><path className="ah" d={`M${f1(-R)} 182l11 -3.4v6.8ZM${f1(R)} 182l-11 -3.4v6.8Z`} /><rect x="-58" y="168" width="116" height="28" className="bx" /><text textAnchor="middle" y="189" className="big">Ø {o.size}%</text></svg><p>Pull up or down to scale the drawing.</p></section>
      <section><h2>2. Timing</h2><Time name="Rest time" value={o.dwell} put={o.setDwell} min={0} max={1000} step={10} off={!o.rest} /><p>{o.rest ? "Rest this long on a part and it opens. Pull the edge." : "Nothing opens by itself."}</p><Choice name="Choose by" value={o.rest} options={REST} set={o.setRest} />
        <h2 className="mt">3. Trigger</h2><button type="button" className="ks" onClick={o.record} title="Change the shortcut"><Keys o={o} ask="Press the new keys" /></button><Choice name="Mouse button" value={o.mouse} options={KEYS} set={o.setMouse} /><Choice name="Press or hold" value={o.hold} options={HOLD} set={o.setHold} />{o.hold && <Time name="How long to hold" value={o.holdMs} put={o.setHoldMs} min={100} max={1500} step={50} />}</section>
      <section className="nt"><h2>General notes</h2>
        <ol>{SWITCHES.map((s) => <li key={s.key}><button type="button" role="switch" aria-checked={o.flags[s.key]} onClick={() => o.flip(s.key)}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 3H21V21H3Z" />{o.flags[s.key] && <path className="x" d="M5 12L10 18L22 1" />}</svg>{s.text}</button></li>)}<li>In a folder:<Choice name="In a folder" value={o.enter} options={ENTER} set={o.setEnter} /></li><li>Paper:<Choice name="Paper" value={o.mode} options={[["dark", "Blueprint"], ["light", "White print"]] as const} set={o.setMode} /></li></ol>
        <Every o={o} go={go} />
        <h2 className="mt">Revisions</h2>
        {list?.length ? <table className="rv"><tbody>{list.map((v, i) => <tr key={v.name}><td>{letter(list.length - 1 - i)}</td><td>{when(v.saved)}</td><td>{plural(count(v.cfg.menu), "part")}</td><td>{JSON.stringify(v.cfg) === now ? "This drawing" : <button type="button" onClick={() => r.setCfg(v.cfg)}>Bring back</button>}</td></tr>)}</tbody></table> : <p>{problem || (list ? "No earlier versions yet." : "")}</p>}
      </section>
    </div>
  );
}

const Zone = ({ of, c }: { of: (string | number)[]; c: string }) => <div className={"zn " + c} aria-hidden="true">{of.map((x) => <i key={x}>{x}</i>)}</div>;
export function DraftRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), tab = (p: Place, text: string, on = place === p) => <button type="button" className="tb2" aria-pressed={on} onClick={() => go(p)}>{text}</button>;
  return (
    <div className="rm dq">
      <Zone of={[1, 2, 3, 4, 5, 6, 7, 8]} c="zt" /><Zone of={["A", "B", "C", "D"]} c="zl" />
      <div className="sh">
        <header><h1>{r.name}</h1>{tab("menu", "Assembly")}{tab("options", "Dimensions", place === "options" || place === "full")}{tab("looks", "Looks")}{tab("file", "File")}<i />{r.help}<Saving r={r} /></header>
        {place === "menu" ? <Sheet1 m={m} /> : place === "options" ? <Sheet2 r={r} o={o} go={go} /> : <Plain r={r} place={place} />}
      </div>
      <MoreSheet m={m} />
    </div>
  );
}
