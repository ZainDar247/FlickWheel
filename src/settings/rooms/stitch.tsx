/** Stitch: the menu is a quilt, one block for every folder. The options come from the sewing box: a zip, a tape measure, buttons. */
import { FELT, feltOf } from "../../looks/palette";
import { rnd } from "../../looks/kit";
import type { NodeT } from "../../lib/types";
import { Acts, box, Choice, does, ENTER, Every, groups, HOLD, Ic, Icons, item, Keys, KEYS, Kinds, label, MoreSheet, Name, part, Plain, REST, Saving, Sym, SWITCHES, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, vars, type Menu, type Options, type Place, type RoomProps } from "./kit";

const felt = (m: Menu, n: NodeT) => (n.color && CSS.supports("color", n.color) ? n.color : feltOf(m.menu, n.id));

function Quilt({ m }: { m: Menu }) {
  const drag = useDrag(m), { node: n } = m;
  return (
    <div className="qm" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <div className="ql" data-scroll="">
        {groups(m.menu).map(({ n: f, list, parent, depth }, i) => (
          <section key={f?.id ?? ""} className={`qb q${i % 5}${f ? "" : " ma"}${f && f === n ? " on" : ""}`} {...box(f)}>
            <h2>{f ? <><button type="button" {...item(m, f)}>{label(f)}</button>{parent && <small>in {label(parent)}</small>}</> : "The ring"}</h2>
            <div>
              {list.map((x, j) => <button type="button" key={x.id} {...item(m, x, "x")} className={"pt" + (x === n ? " on" : "") + (x.children ? " fo" : "")} style={vars({ "--c": felt(m, x), "--r": `${((rnd(j * 7 + depth) - 0.5) * 4).toFixed(1)}deg` })}>{x.children && <i />}<Sym n={x} size={x.children ? 21 : 25} sw={2.2} /><span>{label(x)}</span></button>)}
              <button type="button" className="pt pls" aria-label={f ? `Sew something on ${label(f)}` : "Sew something on"} title="Sew something on" onClick={() => m.add(false, f?.id ?? null)}><Ic name="Plus" size={24} sw={2.2} /></button>
            </div>
          </section>
        ))}
        <button type="button" className="nw2" onClick={() => m.add(true, null)}><Ic name="Plus" size={20} sw={2.2} />New pocket</button>
      </div>
      <aside data-scroll="">
        {n ? (
          <>
            <div className="bg" style={vars({ "--c": felt(m, n) })}><Sym n={n} size={44} sw={2.1} /></div><Name m={m} /><Todo m={m} />
            {n.children ? <p>A pocket with {n.children.length || "nothing"} inside.</p> : <><div className="kd" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <Ic name={k.icon} size={19} sw={2} />}</Kinds></div><p>{does(n)}</p><Target m={m} /></>}
            <div className="sps" role="group" aria-label="Felt">{FELT.slice(0, 10).map((c, i) => <button type="button" key={c} aria-label={`Felt ${i + 1}`} title={n.color === c ? "Back to its usual felt" : undefined} aria-pressed={n.color === c} style={vars({ "--c": c })} onClick={() => m.patch({ color: n.color === c ? undefined : c })} />)}</div>
            <div className="ico" role="group" aria-label="Icon"><Icons m={m} size={18} /></div><div className="ac"><Acts m={m} remove="Unpick" /></div>
          </>
        ) : <p>Choose a patch.</p>}
      </aside>
      {drag.ghost}
    </div>
  );
}

const TEETH = Array.from({ length: 50 }, (_, i) => i * 2 + 1);
function Zip({ value, put, min, max, step, name, off }: { value: number; put: (v: number) => void; min: number; max: number; step: number; name: string; off?: boolean }) {
  const d = useDial<HTMLDivElement>(value, put, { min, max, step, label: name, text: `${value} ms`, by: "along" }), at = part(value, min, max) * 100, teeth = TEETH.map((x) => <i key={x} style={vars({ left: `${x}%`, "--o": `${x < at ? Math.min(15, (at - x) * 0.9).toFixed(1) : 0}px` })} />);
  return <div className={"zi" + (off ? " off" : "")} {...d}><div className="tt">{teeth}</div><div className="tt dn">{teeth}</div><b style={{ left: `${at}%` }} /></div>;
}
function Button({ on, text, c, flip }: { on: boolean; text: string; c: string; flip: () => void }) {
  const a = on ? 20 : -8, b = on ? 40 : 12;
  return <button type="button" role="switch" aria-checked={on} style={vars({ "--c": c })} onClick={flip}><svg viewBox="-60 -34 120 68" width="150" height="85" aria-hidden="true"><path className="lp3" d={`M-60 -24H${a}Q${b} -24 ${b} 0T${a} 24H-60Z`} /><path className="sg" d={`M-60 -17H${a - 2}Q${b - 8} -17 ${b - 8} 0T${a - 2} 17H-60`} />{!on && <path className="bhl" d="M-14 0H4" />}<g transform={`translate(${on ? 18 : 38} 0)`}><circle r="15" className="bt1" /><circle r="10.5" className="bt2" /><path className="bt3" d="M-4 -4L4 4M4 -4L-4 4" /></g></svg><span>{text}</span></button>;
}

function SewingBox({ o, go }: { o: Options; go: (p: Place) => void }) {
  const tape = useDial<HTMLDivElement>(o.size, o.setSize, { min: 40, max: 150, step: 5, label: "Size", text: `${o.size}%`, by: "along" });
  return (
    <div className="box" data-scroll="">
      <section className="zp"><h2>{o.rest ? `Rest for ${o.dwell} ms` : "Click to open"}</h2><Zip name="Rest time" value={o.dwell} put={o.setDwell} min={0} max={1000} step={10} off={!o.rest} /><p>{o.rest ? "Pull the zip. The further it is open, the longer you rest." : "The zip only counts when resting opens things."}</p><Choice name="Choose by" value={o.rest} options={REST} set={o.setRest} /></section>
      <section className="ky"><h2>Opens with</h2><button type="button" className="ks" onClick={o.record} title="Change the shortcut"><Keys o={o} ask="Press the new keys" /></button><Choice name="Mouse button" value={o.mouse} options={KEYS} set={o.setMouse} /><Choice name="Press or hold" value={o.hold} options={HOLD} set={o.setHold} />{o.hold && <><Zip name="How long to hold" value={o.holdMs} put={o.setHoldMs} min={100} max={1500} step={50} /><p>Hold for {o.holdMs} ms.</p></>}</section>
      <section className="tp2"><h2>Size {o.size}%</h2><div className="tpe" {...tape}><span>{Array.from({ length: 23 }, (_, i) => <i key={i} className={i % 2 ? "" : "l"}>{i % 2 ? "" : 40 + i * 5}</i>)}</span><b style={{ left: `${part(o.size, 40, 150) * 100}%` }} /></div></section>
      <section className="bts"><h2>Buttoned is on</h2><div>{SWITCHES.map((s, i) => <Button key={s.key} on={o.flags[s.key]} text={s.text} c={FELT[[0, 2, 1, 3][i]]} flip={() => o.flip(s.key)} />)}</div></section>
      <section className="en"><h2>In a folder</h2><Choice name="In a folder" value={o.enter} options={ENTER} set={o.setEnter} /></section>
      <section className="cl2"><h2>Cloth</h2><Choice name="Cloth" value={o.mode} options={[["light", "Linen"], ["dark", "Denim"]] as const} set={o.setMode} /><Every o={o} go={go} /></section>
    </div>
  );
}

export function StitchRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), door = (p: Place, text: string, on = place === p) => <button type="button" aria-pressed={on} onClick={() => go(p)}>{text}</button>;
  return (
    <div className="rm sq">
      <header><h1>{r.name}</h1>{door("menu", "The quilt")}{door("options", "Sewing box", place === "options" || place === "full")}{door("looks", "Looks")}{door("file", "File")}<i />{r.help}<Saving r={r} /></header>
      {place === "menu" ? <Quilt m={m} /> : place === "options" ? <SewingBox o={o} go={go} /> : <Plain r={r} place={place} />}
      <MoreSheet m={m} />
    </div>
  );
}
