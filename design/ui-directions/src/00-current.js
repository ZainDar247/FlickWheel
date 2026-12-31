/* Replica of today's ring (src/ui/Ring.tsx, "Dark" preset): same geometry, timings, wording and 150 ms timer. */
const DESIGN = {
  meta: { no: "00", name: "Today’s look", theme: "dark", autoR: 80 },
  make(E) {
    let t0 = 0, body, tw = [];
    const R0 = 64, R1 = 214, dark = () => S.theme !== "light";
    const C = () => dark() ? { s: "rgb(26 29 41/.95)", h: "rgb(40 47 70/.957)", rim: "rgb(255 255 255/.19)", a: "#4f8cff", c: "rgb(17 19 28/.957)", t: "#fff", u: "#a3abc2", back: "#4a2631" } : { s: "rgb(250 251 254/.957)", h: "rgb(222 233 255/.97)", rim: "rgb(0 0 0/.17)", a: "#1c6ceb", c: "rgb(255 255 255/.97)", t: "#1a1e28", u: "#626a7c", back: "#f3cfd3" };
    const draw = () => {
      const c = C(), n = E.items.length;
      body.innerHTML = E.items.map((it, i) => {
        const a = E.ang(i), h = E.hl === i, [ox, oy] = pol(h ? 9 : 0, a), [x, y] = pol(139, a), d = sector(R0, R1, a - TAU / n / 2, a + TAU / n / 2, 0, 6), bk = it.kind === "back";
        return `<g style="transform:translate(${f1(ox)}px,${f1(oy)}px);transition:transform 110ms ease-out"><path d="${d}" fill="${bk ? c.back : h ? c.h : c.s}" stroke="${h ? c.a : c.rim}" stroke-width="${h ? 2.6 : 1.6}"/>${h ? `<path class="sw" d="${d}" fill="${bk ? "#e24646" : c.a}" opacity=".9" clip-path="url(#cl0)"/>` : ""}<g transform="translate(${f1(x)} ${f1(y - 11)})" style="color:${c.t}">${iconG(it.icon, 34)}<text y="37" text-anchor="middle" font-size="13" font-weight="500" fill="${c.t}">${esc(it.label)}</text></g></g>`;
      }).join("") + `<clipPath id="cl0"><circle r="0"/></clipPath><circle r="58" fill="${c.c}" stroke="${c.rim}"/><circle r="57" fill="none" stroke="${c.a}" stroke-width="2" opacity="${E.hl === null ? 0 : .9}"/>` +
        `<text text-anchor="middle" y="${E.hl === null ? -2 : 5}" font-size="16" font-weight="600" fill="${E.hl === null ? c.u : c.t}">${esc(E.hl !== null ? E.items[E.hl].label : E.folder ? E.folder.label : "")}</text>${E.hl === null ? `<text text-anchor="middle" y="19" font-size="10" fill="${c.u}" opacity=".75">${esc(E.err ? "didn’t open" : E.path.length ? E.path.map((p) => p.label).join(" › ").slice(-18) : "Esc to close")}</text>` : ""}`;
    };
    return {
      inner: R0, extent: 226, capacity: 11, closeMs: 0, fireMs: 0,
      init() { body = el("g", { style: "filter:drop-shadow(0 4px 16px rgba(0,0,0,.5))" }, E.g); E.dwellFor = () => 150; Object.defineProperty(E, "speed", { get: () => 0, set() { } }); },
      arrange() { if (E.path.length && E.items[0].kind !== "back") E.items.unshift({ kind: "back", label: "Back", icon: "Undo2", sub: "" }); },
      open(t) { t0 = t; draw(); }, highlight: draw, level(d, a, o, t) { t0 = t; draw(); }, error: draw,
      frame(now) { const p = prog(now, t0, 150), k = ease.out(p); body.setAttribute("transform", `scale(${.88 + .12 * k})`); body.setAttribute("opacity", k); const c = body.querySelector("#cl0 circle"); if (c) c.setAttribute("r", E.dwell ? lerp(R0, R1, E.dwell) : 0); },
    };
  },
  settings: () => `<div style="height:100%;overflow:auto;background:#0f1117;display:grid;place-items:center;align-content:center;gap:14px;color:#8b91a7;padding:20px"><p style="margin:0">Today’s Settings window, as it is in the app (screenshot, not interactive)</p><img src="shots/00-current-settings-menu.png" alt="Current Settings window, Menu tab" style="max-width:min(1200px,100%);border:1px solid #2a2f42"></div>`,
};
