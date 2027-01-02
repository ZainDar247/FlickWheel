// What happens in each how-to video. Every r.step() starts the next step of the same guide in src/howto/guides.json.
import { brand } from "../brand.mjs";
const web = (id, label, icon, url = "https://example.com") => ({ id, label, icon, action: { type: "url", url } });
const open = (id, label, icon, path) => ({ id, label, icon, action: { type: "open", path } });
const app = (id, label, icon, command) => ({ id, label, icon, action: { type: "run", command } });
/** Made-up and the same in every video. */
export const MENU = {
  version: 1, trigger: { type: "keyboard", shortcut: "Ctrl+Shift+Z" }, behavior: { activation: "hover", dwellMs: 600, warpCursor: true }, theme: { look: "quiet" },
  menu: [
    web("mail", "Mail", "Mail"), web("calendar", "Calendar", "Calendar"),
    { id: "apps", label: "Apps", icon: "AppWindow", children: [app("notepad", "Notepad", "NotebookPen", "notepad.exe"), app("calculator", "Calculator", "Calculator", "calc.exe"), open("paint", "Paint", "Palette", "mspaint.exe")] },
    web("music", "Music", "Headphones"), open("downloads", "Downloads", "Download", "${USERPROFILE}\\Downloads"), web("github", "GitHub", "Code", "https://github.com"),
  ],
};
const button = (text, within = "") => `js:[...document.querySelectorAll(${JSON.stringify(within + " button")})].find(b=>b.textContent.trim()===${JSON.stringify(text)})`;
const field = (label) => `js:[...document.querySelectorAll(".field")].find(f=>f.querySelector(".field-label")?.textContent===${JSON.stringify(label)})?.querySelector("input:not([type=color]),textarea")`;
const row = (id) => `[data-row-id="${id}"]`;
const save = async (r) => { await r.zoom(); await r.click(button("Save", ".actions"), 500); };
const tab = async (r, name) => { await r.click(`js:[...document.querySelectorAll("[role=tab]")].find(t=>t.textContent.trim()===${JSON.stringify(name)})`, 600); };
const settings = (change) => { const c = structuredClone(MENU); change?.(c); return c; };
/** Settings, on the Menu page. */
const start = async (r, change) => { await r.open("/?view=settings", settings(change)); await r.begin(); };
const newItem = async (r, name) => { await r.click(button("Item", ".toolbar"), 400); await r.step(); await r.zoom(".details", 1.6); await r.fill(field("Name"), name); };

const DESKTOP = `<svg viewBox="0 0 960 600" width="100%" height="100%" preserveAspectRatio="none" style="position:fixed;inset:0;z-index:-1"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb3c4"/><stop offset=".7" stop-color="#e9d9bf"/></linearGradient></defs><rect width="960" height="600" fill="url(#sky)"/><path d="M0 380Q150 300 320 350T620 315T960 375V600H0Z" fill="#a9b6a5"/><path d="M0 450Q200 380 420 440T760 410T960 440V600H0Z" fill="#74897c"/><path d="M0 520Q240 450 500 510T960 500V600H0Z" fill="#48635b"/><g transform="translate(60 60)"><rect width="330" height="220" rx="7" fill="#fbfbfa"/><rect width="330" height="26" rx="7" fill="#e6e6e3"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="20" y="${48 + i * 30}" width="${250 - (i * 47) % 120}" height="8" fill="#b9bcbc"/>`).join("")}</g></svg>`;
/** The ring on a made-up desktop. */
const desktop = async (r, change) => {
  await r.open("/?view=overlay", settings(change));
  await r.js(`__mockEmit("menu:close");document.body.style.background="none";document.body.insertAdjacentHTML("afterbegin",${JSON.stringify(DESKTOP)});
    window.__win=(t)=>{document.getElementById("__w")?.remove();if(t)document.body.insertAdjacentHTML("beforeend",'<div id="__w" style="position:fixed;left:330px;top:150px;width:440px;height:290px;border-radius:9px;background:#fff;box-shadow:0 16px 44px #0006;overflow:hidden;font:14px Segoe UI;color:#222;animation:w .18s ease-out"><style>@keyframes w{from{opacity:0;transform:scale(.94)}}</style><div style="background:#eee;padding:8px 13px">'+t+'</div></div>')}`);
};
const ring = (r, x, y) => r.js(`__mockEmit("menu:open",{x:${x},y:${y},w:innerWidth,h:innerHeight})`);
const around = (cx, cy, i, n, d = 112) => [cx + d * Math.sin((2 * Math.PI * i) / n), cy - d * Math.cos((2 * Math.PI * i) / n)];

export const films = {
  async "first-steps"(r) {
    const [cx, cy] = [540, 300];
    await desktop(r); await r.begin(); await r.move([cx, cy], 10); await r.wait(300);
    await r.step(); await r.wait(500); await r.keys("Ctrl+Shift+Z"); await r.wait(350); await ring(r, cx, cy); await r.wait(700); await r.zoom([cx - 210, cy - 200, 420, 400], 1.6);
    await r.step(); r.poster(); await r.js(`const c=JSON.parse(localStorage.getItem("launcher.mock.config"));c.behavior.dwellMs=5000;localStorage.setItem("launcher.mock.config",JSON.stringify(c));__mockEmit("config:changed")`); for (const i of [0, 1, 5, 4]) { await r.move(around(cx, cy, i, 6), 420); await r.wait(480); } await r.move([cx, cy], 300);
    await r.step(); await r.js(`const c=JSON.parse(localStorage.getItem("launcher.mock.config"));c.behavior.dwellMs=600;localStorage.setItem("launcher.mock.config",JSON.stringify(c));__mockEmit("config:changed")`); await r.move(around(cx, cy, 2, 6), 600); await r.wait(1500);
    await r.step(); await r.move([cx, cy], 300); await r.click(undefined, 700);
    await r.step(); await r.move(around(cx, cy, 2, 6), 450); await r.wait(900); await r.move(around(cx, cy, 0, 3), 450); await r.wait(900); await r.js(`__win("Notepad")`); await r.zoom();
  },
  async "add-app"(r) {
    await start(r); await r.step(); await r.wait(400);
    await newItem(r, "Photos"); await r.step(); await r.move(".kind.on"); await r.wait(500); await r.click(".apps-btn", 300); await r.zoom(".help.apps", 1.5); await r.wait(600); await r.fill(".help.apps input", "pho"); await r.wait(500); r.poster(); await r.click(".app-list button", 900);
    await r.zoom(); await r.wait(700); await r.step(); await save(r); await r.wait(600);
  },
  async "add-website"(r) {
    await start(r); await r.step(); await r.click(button("Item", ".toolbar"), 400); await r.zoom(".details", 1.6); await r.fill(field("Name"), "News");
    await r.step(); await r.click(button("Website", ".kinds"), 600); r.poster(); await r.step(); await r.fill(field("URL"), "https://news.example.com"); await r.step(); await save(r);
  },
  async "make-folder"(r) {
    await start(r); await r.step(); await r.click(button("Folder", ".toolbar"), 400); await r.fill(field("Name"), "Work"); await r.step(); await r.zoom(".tree", 1.35);
    await r.drag(row("github"), row("new-folder")); r.poster(); await r.drag(row("calendar"), row("new-folder")); await r.step(); await r.click(row("new-folder"), 300); await r.click(button("Item", ".toolbar"), 400); await r.fill(field("Name"), "Tasks"); await r.click(button("Website", ".kinds"), 300); await r.fill(field("URL"), "https://tasks.example.com"); await r.step(); await save(r);
  },
  async arrange(r) {
    await start(r); await r.step(); await r.zoom(".tree", 1.35); await r.drag(row("github"), row("calendar"), 0.5, 0.15); r.poster(); await r.step(); await r.click(row("music"), 300); for (const b of ["Earlier", "Earlier", "Later"]) await r.click(button(b, ".item-acts"), 450);
    await r.step(); await r.click(button("Duplicate", ".item-acts"), 700); await r.step(); await r.click(button("Delete", ".item-acts"), 900); await r.zoom(); await r.click(button("Undo", ".actions"), 700); await r.click(button("Undo", ".actions"), 500); await r.step(); await save(r);
  },
  async "remote-desktop"(r) {
    await r.open("/scripts/howto/stage.html"); await r.js(`scene.files([["server1.rdp","",""]])`); await r.move([300, 480], 10); await r.begin(); await r.step(); await r.wait(500); await r.js(`await scene.computer(0,"server1")`); await r.js(`const d=document.querySelectorAll(".f div")[1];d.classList.add("hot");for(const c of "Administrator"){d.append(c);await new Promise(r=>setTimeout(r,45))}d.classList.remove("hot")`);
    await r.step(); await r.open("/?view=settings", settings()); await r.js(`window.__mockPick="C:\\\\rdp\\\\server1.rdp"`); await r.click(button("Item", ".toolbar"), 400); await r.zoom(".details", 1.6); await r.fill(field("Name"), "Server 1");
    await r.step(); await r.click(button("Remote desktop", ".kinds"), 600); await r.click(button("Browse…", ".details"), 800); r.poster(); await r.step(); await save(r);
  },
  async "rdp-accounts"(r) {
    await r.open("/scripts/howto/stage.html"); await r.js(`scene.notepad("hosts - Notepad (Administrator)", "# This list gives names to addresses\\n\\n")`); await r.move([760, 520], 10); await r.begin(); await r.step(); await r.wait(600);
    await r.step(); await r.js(`await scene.write("192.168.1.50  office-admin\\n192.168.1.50  office-anna")`);
    await r.step(); await r.js(`scene.files([["admin.rdp","192.168.1.50:3390","Administrator"],["anna.rdp","192.168.1.50:3390","anna"]])`); await r.wait(900); await r.js(`await scene.computer(0,"office-admin:3390")`); await r.js(`await scene.computer(1,"office-anna:3390")`);
    await r.step(); await r.open("/?view=settings", settings((c) => { c.menu = [{ id: "office", label: "Office", icon: "Building", children: [] }, ...c.menu.slice(0, 3)]; }));
    for (const [n, f] of [["Admin", "admin"], ["Anna", "anna"]]) { await r.click(row("office"), 200); await r.js(`window.__mockPick="C:\\\\rdp\\\\${f}.rdp"`); await r.click(button("Item", ".toolbar"), 250); await r.js("document.querySelector('.details').scrollTo(0,0)"); await r.fill(field("Name"), n); await r.click(button("Remote desktop", ".kinds"), 300); await r.click(button("Browse…", ".details"), 400); }
    await r.click(button("Save", ".actions"), 500); await r.step(); await r.open("/scripts/howto/stage.html"); await r.js("scene.map()"); await r.wait(1200); r.poster(); await r.wait(300);
  },
  async "run-command"(r) {
    await start(r); await r.step(); await r.click(button("Item", ".toolbar"), 400); await r.zoom(".details", 1.6); await r.fill(field("Name"), "Dev server"); await r.step(); await r.click(button("Program or command", ".kinds"), 500); await r.click(button("Terminal command", ".details"), 600);
    await r.step(); await r.fill(field("Command"), "npm run dev"); r.poster(); await r.step(); await r.fill(field("Working directory"), "C:\\Projects\\shop"); await r.step(); await save(r);
  },
  async icons(r) {
    await start(r); await r.step(); await r.click(row("music"), 500); await r.step(); await r.zoom(".details", 1.6); await r.click(`js:document.querySelector(".icon-picker .btn")`, 400); await r.type("guitar"); await r.wait(500); r.poster(); await r.click('.icon-cell[title="Guitar"]', 700);
    await r.step(); await r.js(`const s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#12a594"/><path d="M26 44V20l20-4v24" fill="none" stroke="#fff" stroke-width="5"/><circle cx="21" cy="44" r="6" fill="#fff"/><circle cx="41" cy="40" r="6" fill="#fff"/></svg>';window.__mockPick="images/music.png";window.__mockImages={"images/music.png":"data:image/svg+xml;base64,"+btoa(s)}`); await r.click(".extra > summary", 500); await r.click(`js:[...document.querySelectorAll(".field")].find(f=>f.querySelector(".field-label")?.textContent==="Image").querySelector(".btn")`, 900);
    await r.step(); await r.move(field("Slice colour")); await r.fill(field("Slice colour"), "#12a594"); await r.step(); await save(r);
  },
  async shortcut(r) {
    await start(r); await r.step(); await tab(r, "Trigger"); await r.step(); await r.zoom(".trigger-card", 1.5); await r.click(button("Record"), 600); await r.keys("Ctrl+Alt+Space"); await r.wait(300); await r.key(" ", "Space", 3, 32); await r.wait(900); r.poster();
    await r.step(); await r.zoom(); await r.click(button("+ Mouse button"), 900); await r.step(); await save(r);
  },
  async looks(r) {
    await start(r); await r.step(); await tab(r, "Appearance"); await r.move(".look-grid", 500, 0.5, 0.3); await r.step(); await r.click(`js:[...document.querySelectorAll(".look-card")].find(c=>c.querySelector("b").textContent==="Detent")`, 900); await r.js(`const c=document.querySelector(".content");c.scrollTo(0,0)`);
    const b = await r.box(".look-preview.big"), cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2; await r.move([cx, cy], 500); await r.js("0"); for (const i of [1, 2, 3]) { await r.move(around(cx, cy, i, 6, 95), 330); await r.wait(260); } await r.move([cx, cy], 300); r.poster();
    await r.step(); await r.click(button("Dark"), 1000); await r.step(); const s = await r.box(`.appearance input[type=range]`); await r.move([s[0] + s[2] * 0.545, s[1] + s[3] / 2], 500); await r.down(); await r.move([s[0] + s[2] * 0.36, s[1] + s[3] / 2], 900); await r.wait(250); await r.move([s[0] + s[2] * 0.48, s[1] + s[3] / 2], 600); await r.up(); await r.step(); await save(r);
  },
  async customize(r) {
    const range = (k) => `js:document.querySelector('[data-opt="${k}"] input')`;
    await start(r); await r.step(); await tab(r, "Appearance"); await r.move(".fold", 700); await r.step(); await r.click(`.sets button:nth-child(2)`, 1100); await r.click(`.sets button:nth-child(4)`, 1100); await r.click(`.sets button:nth-child(2)`, 700);
    await r.step(); await r.click(`[data-group="size"] .fold`, 500); for (const [k, to] of [["centreSize", 0.75], ["ringWidth", 0.6]]) { const b = await r.box(range(k)), y = b[1] + b[3] / 2; await r.move([b[0] + b[2] * (k === "centreSize" ? 0.4 : 0.335), y], 500); await r.down(); await r.move([b[0] + b[2] * to, y], 900); await r.up(); await r.wait(400); } r.poster();
    await r.step(); await r.click(`[data-opt="ringWidth"] .undo`, 900); await r.step(); await save(r);
  },
  async "settings-look"(r) {
    const skin = (t) => `js:[...document.querySelectorAll(".skin")].find(c=>c.textContent===${JSON.stringify(t)})`;
    await start(r); await r.step(); await tab(r, "Appearance"); await r.move(skin("Same as the ring"), 700); await r.step(); await r.click(skin("Fan"), 1300); r.poster(); await r.click(skin("Ferro"), 1300); await r.click(skin("Headline"), 1300); await r.step(); await r.click(skin("Same as the ring"), 1200); await r.click(skin("Detent"), 900); await r.step(); await save(r);
  },
  async behaviour(r) {
    const check = (t) => `js:[...document.querySelectorAll(".check")].find(c=>c.textContent.includes(${JSON.stringify(t)})).querySelector("input")`;
    await start(r); await r.step(); await tab(r, "Behaviour"); await r.step(); await r.zoom([215, 60, 560, 330], 1.6); await r.click(button("Mouse click"), 900); await r.click(button("Mouse hover"), 700); r.poster();
    await r.step(); const s = await r.box(`.content input[type=range]`); await r.move([s[0] + s[2] * 0.6, s[1] + s[3] / 2], 500); await r.down(); await r.move([s[0] + s[2] * 0.42, s[1] + s[3] / 2], 500); await r.move([s[0] + s[2] * 0.72, s[1] + s[3] / 2], 900); await r.up(); await r.step(); await r.click(check("Move the ring"), 1000); await r.click(check("Move the ring"), 500); await r.step(); await save(r);
  },
  async undo(r) {
    await start(r); await r.step(); await r.click(row("music"), 250); await r.click(button("Delete", ".item-acts"), 700); await r.click(button("Undo", ".actions"), 800); await r.step(); await r.click(row("mail"), 250); await r.click(button("Delete", ".item-acts"), 400); await r.click(row("calendar"), 200); await r.click(button("Delete", ".item-acts"), 500); await r.click(button("Revert", ".actions"), 800);
    for (const a of [["config", "reset", "--force"], ["theme", "detent"], ["add", "item", "News", "--url", "https://news.example.com"], ["remove", "web"]]) r.cli(...a);
    await r.step(); await r.open("/scripts/howto/stage.html"); await r.js("scene.terminal()"); await r.js(`await scene.run("${brand.command} undo",${JSON.stringify(r.cli("undo"))})`); await r.wait(900); r.poster();
    await r.step(); await r.js(`await scene.run("${brand.command} backup list",${JSON.stringify(r.cli("backup", "list").split("\n").slice(0, 5).join("\n"))})`); await r.wait(900); await r.js(`await scene.run("${brand.command} backup restore 3",${JSON.stringify(r.cli("backup", "restore", "3"))})`);
  },
  async "command-line"(r) {
    const say = async (c, ...a) => r.js(`await scene.run(${JSON.stringify(c)},${JSON.stringify(r.cli(...a))})`);
    r.cli("config", "reset", "--force");
    await r.open("/scripts/howto/stage.html"); await r.js("scene.terminal()"); await r.move([850, 560], 10); await r.begin(); await r.step(); await r.wait(300); await say(`${brand.command} list`, "list"); await r.step(); await say(`${brand.command} add item --label "Notes" --command notepad.exe`, "add", "item", "--label", "Notes", "--command", "notepad.exe"); await r.wait(500); await say(`${brand.command} list`, "list"); r.poster();
    await r.step(); await r.js("scene.clear()"); await r.js(`await scene.run("${brand.command} help add",${JSON.stringify(r.cli("help", "add").split("\n").slice(0, 11).join("\n"))})`); await r.step(); await r.js("scene.terminal('AI assistant')"); await r.js(`const p=document.querySelector(".term pre");const say=async(who,t,c)=>{const d=document.createElement("div");d.innerHTML="<"+c+">"+who+"</"+c+"> <span></span>";d.style.marginBottom="12px";p.append(d);for(const w of t.split(" ")){d.lastChild.append(w+" ");await new Promise(r=>setTimeout(r,70))}await new Promise(r=>setTimeout(r,350))};await say("You","Run ${brand.command} docs ai. Then add a folder Clients with these three RDP files in it.","b");await say("Assistant","Done: a folder Clients with Acme, Birch and Cedar is in your ring.","i")`);
  },
  async "startup-updates"(r) {
    const check = (t) => `js:[...document.querySelectorAll(".check")].find(c=>c.textContent.includes(${JSON.stringify(t)})).querySelector("input")`;
    await start(r); await r.step(); await tab(r, "Behaviour"); await r.step(); await r.move(check(`Start ${brand.name}`), 700); await r.zoom([215, 200, 600, 380], 1.5); await r.click(undefined, 800); await r.step(); await r.click(button("Check now"), 1200); await r.step(); await r.zoom();
    await r.js(`__mockEmit("update:changed",{current:"0.1.0",installed:true,available:"0.2.0",installing:false,percent:0,error:null});document.querySelector(".content").scrollTo(0,0)`); await r.wait(500); r.poster(); await r.move(button("Update", ".banner"), 900); await r.wait(600);
  },
};
