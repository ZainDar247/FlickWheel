// Records the how-to videos from the real user interface:  npm run howto            all of them
//                                                          npm run howto -- looks   only these
// Needs Microsoft Edge, and the CLI built once (dotnet build app/Launcher.Cli). What happens in each video is in films.mjs;
// the texts are in src/howto/guides.json. Run it again after changing how Settings or the ring looks.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { brand, fill } from "../brand.mjs";
import { launch, wait } from "./browser.mjs";
import { films, MENU } from "./films.mjs";
import { webm } from "./webm.mjs";

const root = resolve(import.meta.dirname, "../.."), out = join(root, "public/howto"), timings = join(root, "src/howto/timings.json"), URL_ = "http://localhost:1421";
const W = 960, H = 600, VIDEO = [1200, 750], POSTER = [480, 300];
const guides = JSON.parse(fill(readFileSync(join(root, "src/howto/guides.json"), "utf8")));
const only = process.argv.slice(2), todo = guides.filter((g) => !only.length || only.includes(g.id));
if (!todo.length) { console.error(`No such guide. There are: ${guides.map((g) => g.id).join(", ")}`); process.exit(1); }
mkdirSync(out, { recursive: true });

// a pointer people can see, and the keys that are pressed
const PROPS = `if (!window.__props) { window.__props = 1; addEventListener("DOMContentLoaded", () => {
  const s = document.createElement("style"); s.textContent = "#__c{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform}#__c i{position:absolute;left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;background:#ffb400;opacity:0}#__c.down i{opacity:.55}#__k{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:2147483647;display:flex;gap:9px;pointer-events:none;transition:opacity .2s}#__k kbd{all:unset;font:600 24px 'Segoe UI';background:#16181c;color:#fff;padding:9px 18px;border-radius:9px;box-shadow:0 4px 0 #000}*{caret-color:auto}"; document.head.append(s);
  const c = document.createElement("div"); c.id = "__c"; c.innerHTML = '<i></i><svg width="27" height="27" viewBox="0 0 24 24" style="position:absolute;left:-4px;top:-2px"><path d="M4 2l15 11.5-7 .8L8 21z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>'; c.style.transform = "translate(-60px,-60px)"; document.documentElement.append(c);
  const at = (e) => { c.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)"; };
  addEventListener("mousemove", at, true); addEventListener("mousedown", () => c.classList.add("down"), true); addEventListener("mouseup", () => setTimeout(() => c.classList.remove("down"), 130), true);
  window.__keys = (t) => { document.getElementById("__k")?.remove(); if (!t) return; const k = document.createElement("div"); k.id = "__k"; k.innerHTML = t.split("+").map((x) => "<kbd>" + x + "</kbd>").join(""); document.documentElement.append(k); };
}); }`;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A film that gets stuck ends with an error, so that it can be tried again. */
async function record(guide) {
  const edge = await launch(W, H, 1.5);
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${guide.id}: got stuck`)), 150_000); });
  try { await Promise.race([make(guide, edge), late]); } finally { clearTimeout(timer); await edge.close(); }
}

async function make(guide, edge) {
  {
    const p = await edge.page(), film = films[guide.id];
    if (!film) throw new Error(`films.mjs has no film for ${guide.id}`);
    await p.send("Runtime.addBinding", { name: "__mockWarp" });
    await p.send("Page.addScriptToEvaluateOnNewDocument", { source: PROPS });
    // a few seconds after its start Edge slides in a bar that takes some of the page: let that happen first
    await p.send("Page.navigate", { url: URL_ + "/scripts/howto/stage.html" }); await wait(500); await p.fit();
    for (let i = 0; i < 60 && (await p.js("return innerHeight")) === H; i++) await wait(250);
    await p.fit();
    const frames = [], sizes = new Set(), cuts = [], starts = [], cams = [{ t: 0, view: [0, 0, 1] }], clock = () => Date.now() / 1000;
    p.on["Page.screencastFrame"] = (f) => { frames.push([f.metadata.timestamp, f.data]); sizes.add(`${f.metadata.deviceWidth}x${f.metadata.deviceHeight}`); p.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); };
    let warped = false, x = W / 2, y = H / 2, button = "none", stepStart = 0, step = -1, began = 0, poster;
    const mouse = (type, extra = {}) => p.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? button : "left", buttons: button === "left" ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1, ...extra });
    p.on["Runtime.bindingCalled"] = (b) => { if (b.name === "__mockWarp") { [x, y] = b.payload.split(",").map(Number); warped = true; mouse("mouseMoved"); } };

    const r = {
      js: p.js, wait, W, H, menu: MENU,
      cli: (...args) => { const e = join(root, "app/Launcher.Cli/bin/Debug/net10.0", brand.command + ".exe"); if (!existsSync(e)) throw new Error("build the CLI first: dotnet build app/Launcher.Cli"); return spawnSync(e, [...args, "--config-dir", join(root, "build/howto-" + guide.id)], { encoding: "utf8" }).stdout.trimEnd(); },
      /** Leaves out of the video whatever happens in here. */
      cut: async (what) => { const t = clock(); await what(); await wait(150); cuts.push([t, clock()]); },
      async open(path, config) {
        const go = async () => {
          if (config) await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `if(!sessionStorage.__set${frames.length}){sessionStorage.__set${frames.length}=1;localStorage.setItem("launcher.mock.config",${JSON.stringify(JSON.stringify(config))})}` });
          await p.send("Page.navigate", { url: URL_ + path });
          const ready = path.startsWith("/?") ? `return !!document.querySelector("#root > *") && typeof __mockEmit === "function"` : "return !!window.scene";
          for (let i = 0; i < 150; i++) { await wait(100); if (await p.js(ready).catch(() => false)) break; }
          await p.js("await document.fonts.ready").catch(() => {}); await wait(700); await mouse("mouseMoved");
        };
        if (began) await r.cut(go); else await go();
      },
      async box(q) { const b = await p.js(`const e=${q.startsWith("js:") ? q.slice(3) : `document.querySelector(${JSON.stringify(q)})`};if(!e)return null;e.scrollIntoView({block:"nearest",inline:"nearest"});await new Promise(r=>setTimeout(r,60));const b=e.getBoundingClientRect();return [b.left,b.top,b.width,b.height]`); if (!b) throw new Error(`${guide.id}: nothing matches ${q}`); return b; },
      async move(to, ms, fx = 0.5, fy = 0.5) {
        const [tx, ty] = Array.isArray(to) ? to : await r.box(to).then((b) => [b[0] + b[2] * fx, b[1] + b[3] * fy]);
        const sx = x, sy = y, d = Math.hypot(tx - sx, ty - sy), T = ms ?? Math.min(900, 260 + d * 1.1), t0 = performance.now();
        warped = false;
        while (!warped) { // the ring may put the pointer back in its middle: then this movement is over
          const t = Math.min(1, (performance.now() - t0) / T), e = ease(t); x = sx + (tx - sx) * e; y = sy + (ty - sy) * e; await mouse("mouseMoved"); if (t >= 1) break; await wait(12); }
      },
      async down() { button = "left"; await mouse("mousePressed"); }, async up() { button = "none"; await mouse("mouseReleased"); },
      async click(to, pause = 350, fx, fy) { if (to) await r.move(to, undefined, fx, fy); await wait(130); await r.down(); await wait(70); await r.up(); await wait(pause); },
      async drag(from, to, fx = 0.5, fy = 0.5) { await r.move(from); await wait(150); await r.down(); await wait(330); await r.move(to, 1000, fx, fy); await wait(450); await r.up(); await wait(400); },
      async type(text, ms = 48) { for (const c of text) { await p.send("Input.insertText", { text: c }); await wait(ms); } await wait(250); },
      async fill(q, text) { await r.click(q, 120); await p.js("document.activeElement.select?.()"); await wait(180); await r.type(text); },
      async key(key, code, mods = 0, vk = 0) { for (const type of ["rawKeyDown", "keyUp"]) await p.send("Input.dispatchKeyEvent", { type, key, code, modifiers: mods, windowsVirtualKeyCode: vk }); },
      keys: async (t, ms = 1100) => { await p.js(`__keys(${JSON.stringify(t)})`); if (ms) setTimeout(() => p.js("__keys('')").catch(() => {}), ms); },
      /** Move in on an element (or a [left, top, width, height] box); nothing = the whole picture again. */
      async zoom(q, most = 1.75) {
        let view = [0, 0, 1];
        if (q) { const [l, t, w, h] = Array.isArray(q) ? q : await r.box(q), s = Math.max(1 / most, Math.min(1, Math.max((w + 50) / W, (h + 50) / H))); view = [Math.min(1 - s, Math.max(0, (l + w / 2) / W - s / 2)), Math.min(1 - s, Math.max(0, (t + h / 2) / H - s / 2)), s]; }
        cams.push({ t: clock(), view }); await wait(520);
      },
      /** The next step of the guide begins. The one before it stays long enough to read its text. */
      async step() { if (step >= 0) { const left = Math.min(6500, Math.max(2300, guide.steps[step].length * 42)) - (Date.now() - stepStart); if (left > 0) await wait(left); } step++; stepStart = Date.now(); starts.push(clock()); },
      poster: () => { poster = clock(); },
    };
    r.begin = async () => { began = clock(); cams[0].t = 0; await p.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * 1.5, maxHeight: H * 1.5, everyNthFrame: 1 }); await p.js("document.body.style.outline='0 solid'").catch(() => {}); };
    await film(r);
    await r.step(); starts.pop(); // gives the last step its time
    await wait(700);
    const end = clock();
    await p.send("Page.stopScreencast");
    if (step !== guide.steps.length) throw new Error(`${guide.id}: the film has ${step} steps, the text ${guide.steps.length}`);
    if (sizes.size !== 1) throw new Error(`${guide.id}: the picture changed size (${[...sizes].join(", ")}); record it again`);
    if (p.errors.length) throw new Error(`${guide.id}: ${p.errors[0]}`);

    // ---- cut, zoom, encode ----
    const t0 = starts[0], film_ = (t) => (t - t0 - cuts.reduce((s, [a, b]) => s + (t >= b ? b - a : t > a ? t - a : 0), 0)) * 1000, hidden = (t) => cuts.some(([a, b]) => t > a && t < b);
    const cam = (t) => { let i = cams.length - 1; while (i > 0 && cams[i].t > t) i--; if (!i) return cams[0].view; const k = ease(Math.min(1, (t - cams[i].t) / 0.5)); return cams[i].view.map((v, j) => cams[i - 1].view[j] + (v - cams[i - 1].view[j]) * k); };
    const e = await edge.page();
    await e.send("Page.navigate", { url: URL_ + "/scripts/howto/stage.html" });
    for (let i = 0; i < 100 && !(await e.js("return !!window.encode").catch(() => false)); i++) await wait(100);
    await e.js(`await encode.start(${VIDEO})`);
    let shown = -1, last = "", lastMs = -1, pic;
    for (let t = t0; t <= end; t += 1 / 30) {
      if (hidden(t)) continue;
      let i = shown; while (i + 1 < frames.length && frames[i + 1][0] <= t) i++;
      if (i < 0) i = 0;
      const view = cam(t), key = i + view.map((v) => v.toFixed(4)).join(), ms = film_(t);
      if (key === last && ms - lastMs < 900) continue; // nothing moved
      if (i !== shown) { await e.js(`await encode.image("${frames[i][1]}")`); shown = i; }
      await e.js(`await encode.frame(${ms},${JSON.stringify(view)})`);
      last = key; lastMs = ms;
      if (!pic && t >= (poster ?? (starts.at(-1) + end) / 2)) pic = await e.js(`return await encode.poster(${POSTER})`);
    }
    const ms = film_(end), chunks = (await e.js("return await encode.finish()")).map(([t, k, d]) => [t, k, Buffer.from(d, "base64")]), file = webm(chunks, ...VIDEO, ms);
    writeFileSync(join(out, `${guide.id}.webm`), file);
    writeFileSync(join(out, `${guide.id}.jpg`), Buffer.from(pic, "base64"));
    const all = JSON.parse(readFileSync(timings, "utf8"));
    all[guide.id] = { seconds: +(ms / 1000).toFixed(1), at: starts.map((t) => +Math.max(0, film_(t) / 1000).toFixed(2)) };
    writeFileSync(timings, "{\n" + guides.filter((g) => all[g.id]).map((g) => `  ${JSON.stringify(g.id)}: ${JSON.stringify(all[g.id])}`).join(",\n") + "\n}\n");
    console.log(`${guide.id}: ${(ms / 1000).toFixed(0)} s, ${Math.round(file.length / 1024)} KB, ${(frames.length / (end - began)).toFixed(0)} pictures a second`);
  }
}

// a server of its own that never reloads a page, whatever is written meanwhile
const { createServer } = await import("vite");
const server = await createServer({ root, logLevel: "error", server: { port: 1421, strictPort: true, hmr: false, watch: null } });
await server.listen();
const queue = todo.slice(), failed = [];
// one at a time: side by side they slow each other down, and the videos get choppy
while (queue.length) {
  const g = queue.shift();
  for (let left = 2; ; left--) {
    try { await record(g); break; } catch (e) {
      if (left) { console.log(`again: ${e.message}`); continue; }
      failed.push(g.id); console.error(`FAILED ${e.message}`); break;
    }
  }
}
await server.close();
process.exit(failed.length ? 1 : 0);
