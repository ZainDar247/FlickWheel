/* Pebble: no pages and no forms. What is on the ring is edited on a big pebble; how it works is one paragraph whose words you change. */
DESIGN.room = {
  first: "menu",
  html(S, ui) {
    const n = S.cur && S.cur.n, h = studio.here, lv = studio.level(), R = 128, N = Math.max(1, lv.length), path = h ? studio.chain(h.id) : [];
    const big = () => {
      const per = 12, pg = Math.max(0, Math.floor(lv.indexOf(n) / per)), show = lv.slice(pg * per, pg * per + per), m = show.length + 1, sz = m > 10 ? 50 : 58, i = show.indexOf(n), at = (k) => pol(R, TAU * k / m), [sx, sy] = i >= 0 ? at(i) : [0, 0];
      // the card hangs off the pebble at the height of the chosen icon
      const cy = clamp(sy, -90, 90);
      return `<div class="stage"><div class="steps">${[null, ...path.slice(0, -1)].map((p, j) => h ? `<button class="stone" data-do="up" ${j === path.length - 1 ? "" : "hidden"}>${icon("ArrowLeft", 18, 2)}<span>${p ? esc(p.label) : "Main ring"}</span></button>` : "").join("")}</div>
      <div class="peb" data-drop="into:${h ? h.id : "root"}"><svg class="neck" viewBox="-190 -260 760 520" width="760" height="520">${n && i >= 0 ? `<path d="M150 ${f1(cy * .55 - 62)}C196 ${f1(cy * .8 - 34)} 205 ${f1(cy - 36)} 262 ${f1(cy - 60)}V${f1(cy + 60)}C205 ${f1(cy + 36)} 196 ${f1(cy * .8 + 34)} 150 ${f1(cy * .55 + 62)}Z"/>` : ""}<circle r="184"/></svg>
        ${show.map((x, k) => { const [a, b] = at(k); return `<button class="pi ${x === n ? "on" : ""} ${isF(x) ? "fo" : ""}" style="left:${f1(a)}px;top:${f1(b)}px;--z:${sz}px" ${ui.a(x)} data-drop="before:${x.id}" data-axis="x" ${isF(x) ? `data-fo="1"` : ""} aria-label="${esc(x.label)}">${icon(x.icon, m > 10 ? 23 : 27, 1.8)}<small data-label="${x.id}">${esc(x.label)}</small></button>`; }).join("")}
        ${(() => { const [a, b] = at(m - 1); return `<button class="pi plus" style="left:${f1(a)}px;top:${f1(b)}px;--z:${sz}px" data-do="add" aria-label="Add an item">${icon("Plus", 24, 2)}<small>Add</small></button>`; })()}
        <div class="mid">${h ? `<b data-label="${h.id}">${esc(h.label)}</b><span>${lv.length} inside</span>` : `<b>${lv.length}</b><span>on the ring</span>`}</div></div>
      ${n && i >= 0 ? `<div class="bub" style="top:calc(50% + ${f1(cy)}px)"><div class="in">${ui.edit("label", n.label, "Name")}
        ${isF(n) ? `<p class="line">A folder with <b>${n.children.length || "nothing"}</b> inside.</p><button class="yes" data-do="in">${n.children.length ? "Go inside" : "Fill it"}</button>` : `<div class="kinds" role="radiogroup" aria-label="What it opens">${ui.kinds(n, (k, l, ic) => `${icon(ic, 19, 1.8)}`)}<span>${ui.does(n)}</span></div>${ui.edit("target", n.target, "What should it open?")}`}
        <div class="icos">${ui.icons(n, (x) => icon(x, 19, 1.8))}</div>
        <div class="acts"><button data-do="dup">Duplicate</button>${S.cur.p ? `<button data-do="out">Move out</button>` : ""}<button data-do="del">Delete</button>${isF(n) ? "" : `<button data-do="folder">New folder</button>`}</div></div></div>` : `<div class="bub empty" style="top:50%"><p>Pick something on the pebble, or add to it.</p></div>`}</div>`;
    };
    // a word you can change: two choices swap on click, more choices open a little list, numbers are dragged sideways
    const w = (k, opts) => { const o = opts.find((x) => String(x[0]) === String(S[k])) || opts[0]; if (opts.length === 2) { const q = opts.find((x) => x !== o); return `<button class="w" data-v="${k}:${q[0]}" title="Change to “${q[1]}”">${o[1]}</button>`; } const open = S.word === k; return `<span class="ws"><button class="w" data-v="word:${open ? "" : k}" aria-expanded="${open}">${o[1]}</button>${open ? `<span class="pop">${opts.map((x) => `<button data-v="${k}:${x[0]}" aria-pressed="${x === o}">${x[1]}</button>`).join("")}</span>` : ""}</span>`; };
    const num = (k, a, b, st, u) => `<span class="w num" ${dialAt(k, a, b, st, 'data-by="scrub"')} title="Drag sideways">${S[k]}${u}</span>`;
    const text = () => `<div class="say"><p>I press <button class="w kk" data-do="rec">${ui.keys()}</button>${S.mouse ? "," : ""} ${w("mouse", [["", "and no mouse button"], ["middle", "or the mouse wheel"], ["back", "or the back button"], ["forward", "or the forward button"]])}, and the pebble opens ${w("hold", [[false, "right away"], [true, "after holding for a moment"]])}.</p>
      <p>I ${S.mode === "hover" ? `${w("mode", [["hover", "rest on"], ["click", "click"]])} something for ${num("dwell", 0, 1000, 10, " ms")} to open it` : `${w("mode", [["hover", "rest on"], ["click", "click"]])} something to open it`}. When I go into a folder, ${w("enter", [["pointer", "my pointer jumps back to the middle"], ["ring", "the pebble comes to my pointer"], ["none", "nothing moves"]])}.</p>
      <p>It is ${num("size", 40, 150, 5, "%")} of its normal size, ${w("theme", [["dark", "dark"], ["light", "light"]])}, and ${w("anim", [[true, "it moves softly"], [false, "it stands still"]])}.</p>
      <p>It ${w("startup", [[true, "starts with Windows"], [false, "waits until I start it"]])}, ${w("memory", [[true, "takes a nap when I don’t use it"], [false, "is always wide awake"]])}, and ${w("updates", [[true, "looks for updates every day"], [false, "never looks for updates"]])}.</p></div>`;
    return `<div class="pr" data-mode="${S.room}">${S.room === "how" ? text() : big()}<footer><span class="sw"><button data-room="menu" aria-pressed="${S.room !== "how"}">What’s on it</button><button data-room="how" aria-pressed="${S.room === "how"}">How it works</button></span><i></i>${ui.more("Looks and more")}${ui.save()}</footer></div>`;
  },
};
