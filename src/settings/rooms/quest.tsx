/** Quest: the menu screen of a role-playing game. Items sit in an inventory, folders are chests, options are a battle config, and saving has real slots. */
import { useEffect, useRef, useState } from "react";
import { bridge, type SavedVersion } from "../../lib/bridge";
import { parseConfig, triggerSummary, type Config, type NodeT } from "../../lib/types";
import { EditPreview } from "../../looks/LookRing";
import { iconShapes } from "../../looks/kit";
import { pixelColour } from "../../looks/palette";
import { sprite } from "../../looks/quest";
import { nameParts } from "../../lib/brand";
import { box, does, ENTER, Icons, item, Keys, Kinds, label, MICE, MoreSheet, Name, Plain, plural, Sym, SWITCHES, Target, Todo, useDial, useDrag, useMenu, useOptions, usePlace, type Menu, type Options, type Place, type RoomProps } from "./kit";

/** An icon in real pixels; pictures and emoji stay what they are. */
function Pixels({ n, size = 48 }: { n: NodeT; size?: number }) {
  if (!n.icon || !iconShapes(n.icon) || (n.image && !n.display?.startsWith("icon"))) return <Sym n={n} size={size * 0.7} />;
  const d = sprite(n.icon);
  return <svg className="px" width={size} height={size} viewBox="-24 -24 48 48" shapeRendering="crispEdges" aria-hidden="true"><path className="dk" transform="translate(2 2)" d={d} /><path d={d} /></svg>;
}
const Small = ({ name }: { name: string }) => <svg width="24" height="24" viewBox="-24 -24 48 48" shapeRendering="crispEdges" aria-hidden="true"><path d={sprite(name)} /></svg>;
const colour = (menu: NodeT[], n: NodeT) => ({ "--c": n.color && CSS.supports("color", n.color) ? n.color : pixelColour(menu, n.id) }) as React.CSSProperties;

function Inventory({ m }: { m: Menu }) {
  const { node: n, here, level } = m, slots = Math.max(12, Math.ceil((level.length + 1) / 6) * 6), drag = useDrag(m);
  return (
    <div className="bo p-items" ref={drag.ref} onPointerDown={drag.onPointerDown}>
      <section className="wn inv">
        <h2>{here ? <><button type="button" data-nav="" onClick={m.up} {...box(m.path[m.path.length - 2] ?? null)}>◀ Close chest</button><span>{label(here)}</span></> : "Inventory"}<small>{plural(level.length, "item")}</small></h2>
        <div className="grid" data-scroll="" {...box(here)}>
          {level.map((x) => <button type="button" key={x.id} data-nav="" {...item(m, x, "x")} className={"sl" + (x === n ? " on" : "")} style={colour(m.menu, x)} onDoubleClick={() => x.children && m.into(x.id)}><span className="ti"><Pixels n={x} />{x.children && <em>{x.children.length}</em>}</span><span className="nm">{label(x)}</span></button>)}
          <button type="button" className="sl em" data-nav="" onClick={() => m.add(false)}><span className="ti">+</span><span className="nm">New</span></button>
          {Array.from({ length: slots - level.length - 1 }, (_, i) => <span key={i} className="sl em" aria-hidden="true"><span className="ti" /></span>)}
        </div>
      </section>
      <section className="wn eq" data-scroll="">
        {n ? (
          <>
            <div className="big" style={colour(m.menu, n)}><Pixels n={n} size={96} /></div>
            <div><Name m={m} /><p>{n.children ? `Chest. ${plural(n.children.length, "item")} inside.` : does(n)}</p></div><Todo m={m} />
            {n.children ? n !== here && <button type="button" className="bt" data-nav="" onClick={() => m.into(n.id)}>Open the chest</button>
              : <><div className="tp" role="radiogroup" aria-label="What it opens"><Kinds m={m}>{(k) => k.short}</Kinds></div><Target m={m} /></>}
            <div className="icos" role="group" aria-label="Icon"><Icons m={m}>{(i) => <Small name={i} />}</Icons></div>
            <div className="ac"><button type="button" data-nav="" onClick={() => m.setMore(true)}>All options</button><button type="button" data-nav="" onClick={m.copy}>Copy</button>{m.parent && <button type="button" data-nav="" onClick={m.out}>Take out</button>}<button type="button" data-nav="" onClick={() => m.add(true)}>New chest</button><button type="button" data-nav="" onClick={m.remove}>Drop</button></div>
          </>
        ) : <p>Choose an item.</p>}
      </section>
      {drag.ghost}
    </div>
  );
}

function Line<T extends string | number | boolean>({ name, help, value, options, set }: { name: string; help: string; value: T; options: readonly (readonly [T, string])[]; set: (v: T) => void }) {
  return <div className="ln" data-help={help}><b>{name}</b><span role="radiogroup" aria-label={name}>{options.map(([v, l]) => <button type="button" key={String(v)} role="radio" aria-checked={v === value} data-nav="" onClick={() => set(v)}>{l}</button>)}</span></div>;
}
const BARS = 20;
function Bar({ name, help, value, set, min, max, step, unit }: { name: string; help: string; value: number; set: (v: number) => void; min: number; max: number; step: number; unit: string }) {
  const d = useDial<HTMLSpanElement>(value, set, { min, max, step, label: name, text: value + unit, by: "along" });
  return <div className="ln" data-help={help}><b>{name}</b><span className="br" data-nav="" {...d}>{Array.from({ length: BARS }, (_, i) => <i key={i} className={((value - min) / (max - min)) * BARS > i ? "f" : ""} />)}</span><output>{value}{unit}</output></div>;
}
const ON: [boolean, string][] = [[true, "On"], [false, "Off"]];
const WHY = { startup: "Waits in the tray after you sign in to Windows.", animation: "Hopping, spinning and stars.", saveMemory: "Uses less memory. The first opening after a pause takes half a second.", checkForUpdates: "Tells you when there is a new version." };
function Setup({ o, go }: { o: Options; go: (p: Place) => void }) {
  return (
    <div className="bo"><section className="wn cf" data-scroll="">
      <h2>Config</h2>
      <Line name="Choose by" help="How you pick something from the ring." value={o.rest} set={o.setRest} options={[[true, "Resting"], [false, "Clicking"]]} />
      {o.rest && <Bar name="Rest time" help="How long you stay on an item before it opens." value={o.dwell} set={o.setDwell} min={0} max={1000} step={50} unit=" ms" />}
      <Line name="In a chest" help="What happens to your pointer and the ring when a folder opens." value={o.enter} set={o.setEnter} options={ENTER.map(([v, l]) => [v, l.replace(" goes back to the middle", " returns").replace(" comes to the pointer", " follows").replace("Nothing moves", "Stay")] as const)} />
      <Bar name="Ring size" help="How big the ring is on your screen." value={o.size} set={o.setSize} min={40} max={150} step={5} unit="%" />
      <Line name="Window" help="The colour of these windows and of the ring." value={o.mode} set={o.setMode} options={[["dark", "Midnight"], ["light", "Parchment"]]} />
      {SWITCHES.map((s) => <Line key={s.key} name={s.text} help={WHY[s.key]} value={o.flags[s.key]} set={(v) => v !== o.flags[s.key] && o.flip(s.key)} options={ON} />)}
      {o.problem && <p>{o.problem}</p>}
      <div className="ln" data-help="Every option of the ring as a plain list, and a check for updates."><b /><span><button type="button" data-nav="" onClick={() => go("full")}>Every option…</button></span></div>
    </section></div>
  );
}
function Summon({ o, m, cfg, go }: { o: Options; m: Menu; cfg: Config; go: (p: Place) => void }) {
  return (
    <div className="bo"><section className="wn sp" data-scroll="">
      <h2>Summon the ring</h2>
      <div className="orb"><EditPreview look={cfg.theme?.look ?? "quest"} cfg={cfg} path={[]} id={m.menu.some((n) => n.id === m.sel) ? m.sel : null} onPick={m.pick} /></div>
      <button type="button" className="kyy" data-nav="" onClick={o.record}><Keys o={o} ask="Press the new keys" /></button>
      <p>{o.recording ? "Esc leaves it as it was." : "Press Enter here to learn a new combination."}</p>
      <Line name="Mouse" help="A mouse button that summons the ring too." value={o.mouse} set={o.setMouse} options={MICE} />
      <Line name="Cast" help="Whether one press is enough." value={o.hold} set={o.setHold} options={[[false, "At once"], [true, "After holding"]]} />
      {o.hold && <Bar name="Hold for" help="How long you hold the keys before the ring comes." value={o.holdMs} set={o.setHoldMs} min={100} max={1500} step={50} unit=" ms" />}
      <div className="ln" data-help="Several shortcuts, and every mouse button."><b /><span><button type="button" data-nav="" onClick={() => go("full")}>{o.others > 0 ? `${plural(o.others, "more trigger")}…` : "More triggers…"}</button></span></div>
    </section></div>
  );
}

const count = (ns: NodeT[]): number => ns.reduce((s, n) => s + 1 + count(n.children ?? []), 0);
function when(iso: string): string {
  const d = new Date(iso), min = (Date.now() - d.getTime()) / 60000;
  if (min < 1) return "Just now";
  if (min < 60) return `${plural(Math.floor(min), "minute")} ago`;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), days = Math.round((day(new Date()) - day(d)) / 864e5), time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return days === 0 ? `Today, ${time}` : days === 1 ? `Yesterday, ${time}` : `${d.toLocaleDateString([], { day: "numeric", month: "long" })}, ${time}`;
}
function Saves({ r }: { r: RoomProps }) {
  const [list, setList] = useState<(SavedVersion & { cfg: Config })[] | null>(null), [problem, setProblem] = useState("");
  useEffect(() => { bridge.history(12).then((l) => setList(l.flatMap((v) => { const p = parseConfig(v.raw); return p.ok ? [{ ...v, cfg: p.config }] : []; }))).catch((e) => { setList([]); setProblem(e instanceof Error ? e.message : String(e)); }); }, [r.dirty]);
  const now = JSON.stringify(r.cfg);
  return (
    <div className="bo"><section className="wn sa" data-scroll="">
      <h2>Save</h2>
      <div className="now"><p>{r.dirty ? "You have changes that are not saved yet." : "Everything is saved."}</p><button type="button" className="bt" data-nav="" disabled={!r.dirty} onClick={r.save}>Save now</button><button type="button" className="bt q" data-nav="" disabled={!r.dirty} onClick={r.revert}>Drop changes</button></div>
      {list?.map((v, i) => {
        const same = JSON.stringify(v.cfg) === now;
        return (
          <button type="button" className="ss" key={v.name} data-nav="" disabled={same} onClick={() => r.setCfg(v.cfg)}>
            <span className="nr">{i + 1}</span><span className="pr2">{v.cfg.menu.slice(0, 6).map((n) => <i key={n.id} style={colour(v.cfg.menu, n)}><Pixels n={n} size={24} /></i>)}</span>
            <span><b>{when(v.saved)}</b><small>{plural(count(v.cfg.menu), "item")}, {triggerSummary(v.cfg)}</small></span><span className="ld">{same ? "In use" : "Load"}</span>
          </button>
        );
      })}
      <p>{problem || (list && !list.length ? "No earlier versions yet." : "Loading brings an earlier version back. Nothing is overwritten until you save.")}</p>
    </section></div>
  );
}

const HAND = [".........11.", "........1221", "111111111221", "122222222221", "122222222221", "111112222221", "...112222221", "...122222221", "...112222221", "....12222211", "....1111111."].map((r) => [...r.padEnd(12, ".")].reverse().join(""));
const hand = (v: string) => HAND.map((r, y) => [...r].map((c, x) => (c === v ? `M${x * 2} ${y * 2}h2v2h-2z` : "")).join("")).join("");

/** Text that types itself into the window at the bottom. */
function Message({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(text.length);
    setN(0);
    const t = setInterval(() => setN((v) => { if (v >= text.length) clearInterval(t); return v + 2; }), 16);
    return () => clearInterval(t);
  }, [text]);
  return <section className="wn ms" role="status" aria-label={text}><p aria-hidden="true">{text.slice(0, n)}</p></section>;
}

export function QuestRoom(r: RoomProps) {
  const m = useMenu(r), o = useOptions(r), [place, go] = usePlace(r), [screen, setScreen] = useState<"summon" | "config">("summon"), [saving, setSaving] = useState(false), [help, setHelp] = useState(""), root = useRef<HTMLDivElement>(null), pointer = useRef<SVGSVGElement>(null);
  useEffect(() => { if (place !== "options") setScreen(r.tab === "behavior" ? "config" : screen); }, [place]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (r.tab === "behavior") setScreen("config"); else if (r.tab === "trigger") setScreen("summon"); setSaving(false); setHelp(""); }, [r.tab]);
  const show = saving ? "save" : place === "options" ? screen : place;
  const open = (p: Place, s?: "summon" | "config") => { setSaving(false); setHelp(""); if (s) { setScreen(s); r.setTab(s === "config" ? "behavior" : "trigger"); } go(p); if (s === "config") r.setTab("behavior"); if (s === "summon") r.setTab("trigger"); };

  // the hand points at whatever has the focus or the pointer
  const aim = (e: Element | null) => {
    const h = pointer.current, b = root.current?.getBoundingClientRect();
    if (!h || !b) return;
    if (!e?.isConnected) { h.style.opacity = "0"; return; }
    const q = e.getBoundingClientRect();
    h.style.transform = `translate(${Math.round((q.left - b.left - 20) / 2) * 2}px, ${Math.round((q.top - b.top + q.height / 2 - 13) / 2) * 2}px)`;
    h.style.opacity = "1";
  };
  const over = (e: React.SyntheticEvent) => { const t = e.target as Element, n = t.closest("[data-nav]"), h = t.closest<HTMLElement>("[data-help]"); if (n) aim(n); if (h) setHelp(h.dataset.help!); };
  useEffect(() => { const t = setTimeout(() => aim(root.current?.contains(document.activeElement) && document.activeElement!.matches("[data-nav]") ? document.activeElement : root.current?.querySelector(".sl.on, .cm [aria-pressed=true]") ?? null), 190); return () => clearTimeout(t); }, [show, m.sel]);
  // arrow keys walk over the screen, as in the game
  const walk = (e: React.KeyboardEvent) => {
    const v = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key], from = e.target as HTMLElement;
    if (!v || /^(INPUT|TEXTAREA|SELECT)$/.test(from.tagName) || from.closest(".room-plain, .room-sheet, .look")) return;
    const q = from.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
    let best: HTMLElement | null = null, least = Infinity;
    for (const c of root.current!.querySelectorAll<HTMLElement>("[data-nav]:not(:disabled)")) {
      if (c === from) continue;
      const b = c.getBoundingClientRect(), dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y, ahead = dx * v[0] + dy * v[1], aside = Math.abs(dx * v[1]) + Math.abs(dy * v[0]);
      if (ahead > 6 && ahead + aside * 2.2 < least) { least = ahead + aside * 2.2; best = c; }
    }
    if (best) { e.preventDefault(); best.focus(); best.scrollIntoView({ block: "nearest" }); }
  };
  const n = m.node, text = help || (show === "menu" ? (n ? `${label(n)}. ${n.children ? "A chest. Open it, or drop items on it." : does(n) + "."}` : m.level.length ? "Choose an item." : "Nothing in here yet.") : show === "config" ? "Point at a line to read what it does." : show === "summon" ? "This is how you call the ring from any program." : show === "save" ? "Rest here a while." : show === "looks" ? "Choose the ring and the window you like." : show === "file" ? "For experienced travellers." : "Everything, as a plain list.");
  const cmd = (on: boolean, t: string, click: () => void, mark = false) => <button type="button" data-nav="" aria-pressed={on} onClick={click}>{t}{mark && <u>!</u>}</button>;
  return (
    <div className="rm qr" ref={root} onPointerOver={over} onFocus={over} onKeyDown={walk}>
      <nav className="wn cm">
        <h1>{nameParts()[0]}<br />{nameParts()[1]}</h1>
        {cmd(show === "menu", "Items", () => open("menu"))}{cmd(show === "summon", "Summon", () => open("options", "summon"))}{cmd(show === "config" || show === "full", "Config", () => open("options", "config"))}{cmd(show === "looks", "Looks", () => open("looks"))}{cmd(show === "save", "Save", () => { setSaving(true); setHelp(""); }, r.dirty)}{cmd(show === "file", "File", () => open("file"))}
        <i /><button type="button" data-nav="" disabled={!r.canUndo} onClick={r.undo}>Undo</button><span className="hp">{r.help}</span>
      </nav>
      {show === "menu" ? <Inventory m={m} /> : show === "config" ? <Setup o={o} go={go} /> : show === "summon" ? <Summon o={o} m={m} cfg={r.cfg} go={go} /> : show === "save" ? <Saves r={r} /> : <div className="bo"><section className="wn pl"><Plain r={r} place={show as Place} /></section></div>}
      <Message text={text} />
      <svg className="hnd" ref={pointer} width="24" height="26" viewBox="0 0 24 26" shapeRendering="crispEdges" aria-hidden="true"><path fill="#0b0d1c" d={hand("1")} /><path fill="#fff" d={hand("2")} /></svg>
      <MoreSheet m={m} />
    </div>
  );
}
