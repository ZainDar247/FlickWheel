/** Pebble: no forms. What is on the ring hangs off a big pebble, and how it works is one paragraph whose words can be changed. */
import { useEffect, useRef, useState } from "react";
import { clamp, f1, pol, TAU } from "../../looks/kit";
import { box, does, Ic, Icons, item, Keys, Kinds, kindOf, label, MoreSheet, Name, Plain, Saving, Sym, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, type Menu, type Options, type Place, type RoomProps } from "./kit";

const R = 128, PER = 12;

function Pebble({ m }: { m: Menu }) {
  const { here, level, node } = m, drag = useDrag(m), at = node ? level.indexOf(node) : -1, pages = Math.max(1, Math.ceil(level.length / PER)), [page, setPage] = useState(0);
  useEffect(() => { if (at >= 0) setPage(Math.floor(at / PER)); }, [at]);
  const p = Math.min(page, pages - 1), show = level.slice(p * PER, (p + 1) * PER), slots = show.length + 1, i = node ? show.indexOf(node) : -1, place = (k: number) => { const [x, y] = pol(R, (TAU * k) / slots); return { left: x, top: y, "--z": `${slots > 10 ? 50 : 58}px` } as React.CSSProperties; };
  const y = i >= 0 ? clamp(pol(R, (TAU * i) / slots)[1], -90, 90) : 0, up = m.path.length > 1 ? label(m.path[m.path.length - 2]) : "Main ring";
  return (
    <div className="stage" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      {here && <button type="button" className="stone" onClick={m.up}><Ic name="ArrowLeft" /><span>{up}</span></button>}
      <div className="peb" key={here?.id ?? "ring"}>
        <svg className="neck" viewBox="-190 -260 760 520" width="760" height="520" aria-hidden="true">
          {node && i >= 0 && <path d={`M150 ${f1(y * 0.55 - 62)}C196 ${f1(y * 0.8 - 34)} 205 ${f1(y - 36)} 262 ${f1(y - 60)}V${f1(y + 60)}C205 ${f1(y + 36)} 196 ${f1(y * 0.8 + 34)} 150 ${f1(y * 0.55 + 62)}Z`} />}
          <circle r="184" />
        </svg>
        <div className="round" {...box(here)} />
        {show.map((n, k) => <button type="button" key={n.id} {...item(m, n, "x")} className={"pi" + (n === node ? " on" : "") + (n.children ? " fo" : "")} style={place(k)} onDoubleClick={() => n.children && m.into(n.id)}><Sym n={n} size={slots > 10 ? 23 : 27} /><small>{label(n)}</small></button>)}
        <button type="button" className="pi plus" style={place(slots - 1)} onClick={() => m.add(false)}><Ic name="Plus" size={24} /><small>Add</small></button>
        <div className="mid"><b>{here ? label(here) : level.length}</b><span>{here ? `${level.length} inside` : "on the ring"}</span>
          {pages > 1 && <span className="pager"><button type="button" aria-label="Page before" onClick={() => setPage((p + pages - 1) % pages)}><Ic name="ChevronLeft" /></button>{p + 1}/{pages}<button type="button" aria-label="Next page" onClick={() => setPage((p + 1) % pages)}><Ic name="ChevronRight" /></button></span>}
        </div>
      </div>
      {node && i >= 0 ? (
        <div className="bub" style={{ top: `calc(50% + ${f1(y)}px)` }} key={node.id}>
          <div className="in">
            <Name m={m} /><Todo m={m} />
            {node.children ? <><p className="line">A folder with <b>{node.children.length || "nothing"}</b> inside.</p><button type="button" className="yes" onClick={() => m.into(node.id)}>{node.children.length ? "Go inside" : "Fill it"}</button></>
              : <><div className="kds" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => <Ic name={k.icon} size={19} />}</Kinds><span>{kindOf(node)?.long ?? does(node)}</span></div><Target m={m} /></>}
            <div className="icos" role="group" aria-label="Icon"><Icons m={m} /></div>
            <div className="acts"><button type="button" onClick={() => m.setMore(true)}>All options</button><button type="button" onClick={m.copy}>Duplicate</button>{m.parent && <button type="button" onClick={m.out}>Move out</button>}<button type="button" onClick={() => m.add(true)}>New folder</button><button type="button" onClick={m.remove}>Delete</button></div>
          </div>
        </div>
      ) : <div className="bub empty"><p>Pick something on the pebble, or add to it.</p><button type="button" className="yes" onClick={() => m.add(true)}>New folder</button></div>}
      {drag.ghost}
    </div>
  );
}

/** A word of the text that can be changed: two choices swap, more open a small list. */
function Word<T extends string | number | boolean>({ value, options, set }: { value: T; options: [T, string][]; set: (v: T) => void }) {
  const [open, setOpen] = useState(false), ref = useRef<HTMLSpanElement>(null), now = options.find((o) => o[0] === value) ?? options[0], other = options.find((o) => o !== now)!;
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away); addEventListener("keydown", away);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", away); };
  }, [open]);
  if (options.length === 2) return <button type="button" className="w" title={`Change to “${other[1]}”`} onClick={() => set(other[0])}>{now[1]}</button>;
  return <span className="ws" ref={ref}><button type="button" className="w" aria-expanded={open} onClick={() => setOpen(!open)}>{now[1]}</button>{open && <span className="pop">{options.map((o) => <button type="button" key={String(o[0])} aria-pressed={o === now} onClick={() => { set(o[0]); setOpen(false); }}>{o[1]}</button>)}</span>}</span>;
}
function Num({ value, set, min, max, step, unit, name }: { value: number; set: (v: number) => void; min: number; max: number; step: number; unit: string; name: string }) {
  const d = useDial<HTMLSpanElement>(value, set, { min, max, step, label: name, text: value + unit, by: "scrub" });
  return <span className="w num" title="Drag sideways, or use the arrow keys" {...d}>{value}{unit}</span>;
}
function Story({ o, go }: { o: Options; go: (p: Place) => void }) {
  const mice: [Options["mouse"], string][] = [["", "and no mouse button"], ["middle", "or the mouse wheel"], ["back", "or the back button"], ["forward", "or the forward button"]];
  if (!mice.some((x) => x[0] === o.mouse)) mice.push([o.mouse, `or the ${o.mouse} button`]);
  return (
    <div className="say" data-scroll="">
      <p>I press <button type="button" className="w kk" onClick={o.record}><Keys o={o} ask="the new keys now" /></button> <Word value={o.mouse} set={o.setMouse} options={mice} />, and the pebble opens <Word value={o.hold} set={o.setHold} options={[[false, "right away"], [true, "after holding"]]} />
        {o.hold && <> for <Num value={o.holdMs} set={o.setHoldMs} min={100} max={1500} step={50} unit=" ms" name="How long to hold" /></>}.{o.others > 0 && <> There {o.others === 1 ? "is one more way" : `are ${o.others} more ways`} to open it.</>}</p>
      <p>I <Word value={o.rest} set={o.setRest} options={[[true, "rest on"], [false, "click"]]} /> something {o.rest && <>for <Num value={o.dwell} set={o.setDwell} min={0} max={1000} step={10} unit=" ms" name="How long to rest" /> </>}to open it. When I go into a folder, <Word value={o.enter} set={o.setEnter} options={[["pointer", "my pointer jumps back to the middle"], ["ring", "the pebble comes to my pointer"], ["none", "nothing moves"]]} />.</p>
      <p>It is <Num value={o.size} set={o.setSize} min={40} max={150} step={5} unit="%" name="Size" /> of its normal size, <Word value={o.mode} set={o.setMode} options={[["dark", "dark"], ["light", "light"]]} />, and <Word value={o.flags.animation} set={() => o.flip("animation")} options={[[true, "it moves softly"], [false, "it stands still"]]} />.</p>
      <p>It <Word value={o.flags.startup} set={() => o.flip("startup")} options={[[true, "starts with Windows"], [false, "waits until I start it"]]} />, <Word value={o.flags.saveMemory} set={() => o.flip("saveMemory")} options={[[true, "takes a nap when I don’t use it"], [false, "is always wide awake"]]} />, and <Word value={o.flags.checkForUpdates} set={() => o.flip("checkForUpdates")} options={[[true, "looks for updates every day"], [false, "never looks for updates"]]} />. Remote desktops <Word value={o.flags.serverLights} set={() => o.flip("serverLights")} options={[[true, "show a light if their server answers"], [false, "show no lights"]]} />.</p>
      {o.problem && <p className="small">{o.problem}</p>}
      <p className="small">Several shortcuts, other mouse buttons, or checking for an update now? <button type="button" className="w" onClick={() => go("full")}>Show every option</button></p>
    </div>
  );
}

export function PebbleRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r);
  return (
    <div className="rm pr">
      {place === "menu" ? <Pebble m={m} /> : place === "options" ? <Story o={o} go={go} /> : <Plain r={r} place={place} />}
      <footer>
        <span className="sw"><button type="button" aria-pressed={place === "menu"} onClick={() => go("menu")}>What’s on it</button><button type="button" aria-pressed={place === "options" || place === "full"} onClick={() => go("options")}>How it works</button><button type="button" aria-pressed={place === "looks"} onClick={() => go("looks")}>How it looks</button><button type="button" aria-pressed={place === "file"} onClick={() => go("file")}>Its file</button></span>
        <i />{r.help}<Saving r={r} />
      </footer>
      <MoreSheet m={m} />
    </div>
  );
}
