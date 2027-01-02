/** Riot: a two-page zine. The menu is a gig poster (top of the bill is first on the ring), and the rules are crossed out until they are right. */
import { f1, rnd } from "../../looks/kit";
import { box, Icons, item, Keys, Kinds, label, MoreSheet, Name, part, Plain, plural, Saving, SWITCHES, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, type Menu, type Options, type Place, type RoomProps } from "./kit";
import { needsTarget } from "../../lib/checks";

/** Every letter cut out on its own. */
function Cut({ text, size, salt = 0, max = 16 }: { text: string; size: number; salt?: number; max?: number }) {
  const all = [...text], l = all.length > max ? [...all.slice(0, max - 1), "…"] : all;
  return (
    <span className="ran" aria-label={text} role="img">
      {l.map((c, i) => { const f = (i * 3 + l.length + salt) % 5; return c === " " ? <i key={i} className="sp" /> : <i key={i} className={`k${f} b${(i + l.length + salt) % 4}`} style={{ fontSize: size, transform: `rotate(${f1((rnd(i * 7 + l.length + salt) - 0.5) * 15)}deg) translateY(${f1((rnd(i * 3 + salt) - 0.5) * 5)}px)` }}>{f % 2 ? c.toLocaleLowerCase() : c.toLocaleUpperCase()}</i>; })}
    </span>
  );
}
const ACTS: Record<string, string> = { open: "an app, file or folder", url: "a website", rdp: "a remote PC", run: "a program or command", keys: "nothing: it presses a shortcut", paste: "nothing: it pastes a text or pictures", several: "several things at once", settings: "this window", "close-stuck": "nothing: it kicks out stuck programs" };

function Bill({ m }: { m: Menu }) {
  const drag = useDrag(m), { node: n, here, level } = m, name = n ? label(n) : "", long = level.length > 12;
  return (
    <div className="spread" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <article className="pg lp">
        <div className="tp t1" />
        <header>{here && <button type="button" className="bk2" onClick={m.up} {...box(m.path[m.path.length - 2] ?? null)}>Back to the {m.path.length > 1 ? label(m.path[m.path.length - 2]) : "main"} stage</button>}<h2><Cut text={here ? label(here) : "Tonight"} size={46} salt={2} max={12} /></h2><p>{here ? "On the side stage" : "Live around your pointer"}</p></header>
        <div className="bill" data-scroll="" {...box(here)}>
          {level.map((x, i) => (
            <button type="button" key={x.id} {...item(m, x, "x")} className={`act a${i % 4}${x === n ? " on" : ""}`} style={{ fontSize: long ? 23 : 30, fontStretch: "84%" }} onDoubleClick={() => x.children && m.into(x.id)}>
              <u>{i + 1}</u><span>{label(x)}</span>{x.children && <small>{x.children.length ? "with " + x.children.slice(0, 3).map(label).join(", ") + (x.children.length > 3 ? " and more" : "") : "with nobody yet"}</small>}
            </button>
          ))}
          {!level.length && <p>Nobody booked yet.</p>}
        </div>
        <footer><button type="button" onClick={() => m.add(false)}>Book an act</button><button type="button" onClick={() => m.add(true)}>Add a stage</button><small>Drag names. Top of the bill is first on the ring.</small></footer>
      </article>
      <article className="pg rp" data-scroll="">
        {n ? (
          <>
            <div className="crd" key={n.id}>
              <div className="tp t2" /><div className="tp t3" />
              <h3><Cut text={name || "?"} size={name.length > 9 ? 29 : 38} salt={1} /></h3>
              <label>Really called<Name m={m} /></label><Todo m={m} />
              {n.children ? <><p>A stage of its own. {plural(n.children.length, "act")} on the bill.</p>{n !== here && <button type="button" className="hot" onClick={() => m.into(n.id)}>Go backstage</button>}</>
                : <><div className="wh" role="radiogroup" aria-label="What it opens">It opens <Kinds m={m}>{(k) => ACTS[k.type]}</Kinds></div>{needsTarget(n) && <div className="wr2">Where<Target m={m} /></div>}</>}
            </div>
            <div className="sc2"><button type="button" onClick={() => m.move(-1)}>Higher up</button><button type="button" onClick={() => m.move(1)}>Lower down</button><button type="button" onClick={m.copy}>Photocopy</button>{m.parent && <button type="button" onClick={m.out}>Off this stage</button>}<button type="button" onClick={() => m.setMore(true)}>All options</button><button type="button" className="rip" onClick={m.remove}>Rip out</button></div>
            <div className="stk"><h4>Stickers</h4><div role="group" aria-label="Icon"><Icons m={m} size={22} /></div></div>
          </>
        ) : <p>Pick a name from the poster.</p>}
      </article>
      {drag.ghost}
    </div>
  );
}

/** All choices of a rule: the one that counts is circled, the others are scratched out. */
function Rule<T extends string | boolean>({ value, options, set, seed }: { value: T; options: [T, string][]; set: (v: T) => void; seed: number }) {
  return (
    <>
      {options.map(([v, l], j) => {
        const on = v === value, i = seed * 7 + j * 3;
        return (
          <button type="button" key={String(v)} className={"ru" + (on ? " on" : "")} aria-pressed={on} onClick={() => !on && set(v)}>{l}
            {on ? <svg className="ci" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M12 9C40 -1 88 1 96 17C101 33 60 40 32 37C8 35 -1 25 5 14C12 4 50 1 82 6" /></svg>
              : <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d={`M1 ${f1(9 + rnd(i) * 5)}C22 ${f1(3 + rnd(i + 1) * 5)} 40 16 62 ${f1(6 + rnd(i + 2) * 6)}S92 13 99 ${f1(5 + rnd(i + 3) * 6)}M4 ${f1(13 + rnd(i) * 4)}C30 7 55 17 96 ${f1(10 + rnd(i + 5) * 4)}`} /></svg>}
          </button>
        );
      })}
    </>
  );
}
function Tape({ name, value, set, min, max, step, unit }: { name: string; value: number; set: (v: number) => void; min: number; max: number; step: number; unit: string }) {
  const d = useDial<HTMLSpanElement>(value, set, { min, max, step, label: name, text: value + unit, by: "along" });
  return <span className="tape" {...d}><span className="tk">{Array.from({ length: 21 }, (_, i) => <i key={i} className={i % 5 ? "" : "L"} />)}</span><span className="nd" style={{ left: `${part(value, min, max) * 100}%` }}><b>{value}{unit}</b></span></span>;
}
const YES: [boolean, string][] = [[true, "Yes"], [false, "No"]];
function Rules({ o, go }: { o: Options; go: (p: Place) => void }) {
  const mice: [Options["mouse"], string][] = [["", "only"], ["middle", "or the wheel"], ["back", "or back"], ["forward", "or forward"]];
  const left = [
    <>Hit <button type="button" className="ky" onClick={o.record}><Keys o={o} ask="the new keys" /></button> <Rule seed={1} value={o.mouse} set={o.setMouse} options={mice} /></>,
    <><Rule seed={2} value={o.hold} set={o.setHold} options={[[false, "One press"], [true, "Hold it down"]]} /> and it opens.</>,
    o.hold && <>Hold this long: <Tape name="How long to hold" value={o.holdMs} set={o.setHoldMs} min={100} max={1500} step={50} unit=" ms" /></>,
    <><Rule seed={3} value={o.rest} set={o.setRest} options={[[true, "Resting"], [false, "Clicking"]]} /> picks.</>,
    o.rest && <>Rest this long: <Tape name="Rest time" value={o.dwell} set={o.setDwell} min={0} max={1000} step={10} unit=" ms" /></>,
    <>In a folder, <Rule seed={5} value={o.enter} set={o.setEnter} options={[["pointer", "the pointer jumps back"], ["ring", "the ring follows"], ["none", "nothing moves"]]} />.</>,
  ].filter(Boolean);
  return (
    <div className="spread">
      <article className="pg lp rl" data-scroll=""><div className="tp t1" /><h2><Cut text="The rules" size={44} salt={4} /></h2><ol>{left.map((x, i) => <li key={i}>{x}</li>)}</ol></article>
      <article className="pg rp rl" data-scroll="">
        <div className="tp t4" /><h2><Cut text="House style" size={38} salt={3} /></h2>
        <ol start={left.length + 1}>
          <li>Printed on <Rule seed={6} value={o.mode} set={o.setMode} options={[["dark", "black"], ["light", "white"]]} />.</li>
          <li>This big: <Tape name="Size" value={o.size} set={o.setSize} min={40} max={150} step={5} unit="%" /></li>
          {SWITCHES.map((s, i) => <li key={s.key}>{s.key === "animation" ? "Jump around" : s.text}? <Rule seed={8 + i} value={o.flags[s.key]} set={() => o.flip(s.key)} options={YES} /></li>)}
        </ol>
        {o.problem && <p>{o.problem}</p>}
        <p className="sg2">{o.others > 0 && `${plural(o.others, "more trigger")}. `}<button type="button" onClick={() => go("full")}>Read the small print</button></p>
      </article>
    </div>
  );
}

export function RiotRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), tab = (p: Place, text: string, on = place === p) => <button type="button" aria-pressed={on} onClick={() => go(p)}>{text}</button>;
  return (
    <div className="rm rz">
      {place === "menu" ? <Bill m={m} /> : place === "options" ? <Rules o={o} go={go} /> : <div className="spread one"><article className="pg lp"><div className="tp t1" /><Plain r={r} place={place} /></article></div>}
      <nav>{tab("menu", "The bill")}{tab("options", "The rules", place === "options" || place === "full")}{tab("looks", "Looks")}{tab("file", "File")}<i />{r.help}<Saving r={r} save="Print it" saved="Printed" /></nav>
      <MoreSheet m={m} />
    </div>
  );
}
