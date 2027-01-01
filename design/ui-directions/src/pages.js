/* Settings pages shared by the second round. In the app every look already shares its pages and only brings a frame and a skin; so do these. */
const PAGES = [["menu", "Menu"], ["keys", "Trigger"], ["look", "Appearance"], ["behave", "Behaviour"]];
const page = (S) => (PAGES.some((p) => p[0] === S.page) ? S.page : "menu");
const tabs = (S, inner = (l) => l) => PAGES.map(([k, l], i) => `<button data-nav="${k}" class="tab ${k === page(S) ? "on" : ""}">${inner(l, i, k)}</button>`).join("");
const pagesOf = (S, F, o = {}) => {
  const c = S.cur && S.cur.n, row = o.row || ((n) => `${icon(n.icon, 18, 1.8)}<span data-label="${n.id}">${esc(n.label)}</span>${isF(n) ? `<small>${n.children.length}</small>` : ""}`);
  const P = {
    menu: () => `<div class="mm"><div class="ls"><div class="rows" data-scroll>${nodes().map(({ n, d, l }) => `<button data-pick="${n.id}" class="r ${n === c ? "on" : ""} ${isF(n) ? "fo" : ""}" style="--d:${d}">${row(n, l.indexOf(n), d)}</button>`).join("")}</div><div class="add"><button data-act="add">${icon("Plus", 16, 2)}Item</button><button data-act="addf">${icon("Plus", 16, 2)}Folder</button>${F.undo()}</div></div>
      <div class="ed">${c ? `<div data-preview="${o.zoom || ""}" class="pv"></div><div class="two"><label>Name<input data-edit="label" value="${esc(c.label)}"></label><div><span class="k">What it does</span><p>${isF(c) ? sub(c) : c.does}</p></div></div><div class="mv"><button data-act="up">${icon("ArrowUp", 16, 2)}Up</button><button data-act="down">${icon("ArrowDown", 16, 2)}Down</button><button data-act="del">${icon("Trash2", 16, 2)}Delete</button></div>` : `<p>The ring is empty. Add your first item.</p>`}</div></div>`,
    keys: () => `<div class="st"><div><b>Opens the ring</b>${F.keys()}</div><p>Click the keys, then press the ones you want. Other programs stop receiving that shortcut while FlickWheel runs.</p></div>`,
    look: () => `<div class="lk"><div class="st"><div><b>${o.modeName || "Colours"}</b>${F.seg("theme", [["light", (o.modes || ["Light", "Dark"])[0]], ["dark", (o.modes || ["Light", "Dark"])[1]]])}</div><div><b>Size</b>${F.range("size", 70, 130, 5, "%")}</div></div><div data-preview="${o.zoom || ""}" class="pv"></div></div>`,
    behave: () => `<div class="st"><div><b>Choose by</b>${F.seg("mode", [["hover", "Resting"], ["click", "Clicking"]])}</div>${S.mode === "hover" ? `<div><b>Rest time</b>${F.range("dwell", 150, 800, 10, " ms")}</div>` : ""}<div><b>Start with Windows</b>${F.toggle("startup", "Start with Windows")}</div><div><b>Look for updates daily</b>${F.toggle("updates", "Look for updates daily")}</div></div>`,
  };
  return P[page(S)]();
};
const titleOf = (S) => PAGES.find((p) => p[0] === page(S))[1];
/** repeatable "random" numbers */
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** sound for the looks that have one; off until switched on in the bar */
let _ac;
const beep = (E, f, ms = 30, type = "square", v = .04, f2 = f) => { if (!S.sound || E.embed) return; _ac = _ac || new AudioContext(); const o = _ac.createOscillator(), g = _ac.createGain(), t = _ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + ms / 1000); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000); o.connect(g).connect(_ac.destination); o.start(t); o.stop(t + ms / 1000 + .01); };
