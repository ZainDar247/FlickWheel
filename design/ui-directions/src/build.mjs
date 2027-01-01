// node design/ui-directions/src/build.mjs  -> writes one self-contained HTML file per direction.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const src = dirname(fileURLToPath(import.meta.url)), out = join(src, ".."), read = (f) => readFileSync(join(src, f), "utf8");
const lucide = join(out, "../../node_modules/lucide-react/dist/esm/icons");
const kebab = (s) => s.replace(/([a-z])([A-Z])/g, "$1-$2").replace(/([a-z])(\d)/gi, "$1-$2").toLowerCase();
const core = read("core.js"), icons = {};
async function iconFor(name) {
  if (icons[name]) return true;
  const f = [name, name.replace(/(\d)/, "-$1")].map((n) => join(lucide, kebab(n) + ".mjs")).find(existsSync);
  if (!f) return false;
  const alias = /default \} from '\.\/(.+?)'/.exec(readFileSync(f, "utf8"));
  const m = /__iconData = (\{[\s\S]*?\n?\});/.exec(readFileSync(alias ? join(lucide, alias[1]) : f, "utf8"));
  if (!m) return false;
  icons[name] = new Function("return " + m[1])().node.map(([t, a]) => `<${t} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
  return true;
}
const font = (family, file, weight, extra = "") => `@font-face{font-family:"${family}";font-weight:${weight};${extra}src:url(data:font/woff2;base64,${readFileSync(join(src, "fonts", file)).toString("base64")}) format("woff2")}`;
const FONTS = {
  "02-detent": () => font("Barlow Semi", "barlow-semi-condensed-latin-500-normal.woff2", 500) + font("Barlow Semi", "barlow-semi-condensed-latin-600-normal.woff2", 600),
  "03-flick": () => font("Hanken", "hanken-grotesk-latin-wght-normal.woff2", "100 900"),
  "04-headline": () => font("Archivo", "archivo-latin-wdth-normal.woff2", "100 900", "font-stretch:62% 125%;"),
  "05-fan": () => font("Bricolage", "bricolage-grotesque-latin-wght-normal.woff2", "200 800"),
  "08-atlas": () => font("Alegreya S", "alegreya-sans-latin-500-normal.woff2", 500) + font("Alegreya S", "alegreya-sans-latin-700-normal.woff2", 700) + font("Alegreya S", "alegreya-sans-latin-500-italic.woff2", 500, "font-style:italic;"),
  "09-origami": () => font("Zen Maru", "zen-maru-gothic-latin-500-normal.woff2", 500) + font("Zen Maru", "zen-maru-gothic-latin-700-normal.woff2", 700),
  "10-rose": () => font("Grenze", "grenze-latin-500-normal.woff2", 500) + font("Gotisch", "grenze-gotisch-latin-wght-normal.woff2", "100 900"),
  "11-departures": () => FONTS["02-detent"](),
  "12-quest": () => font("Jersey", "jersey-15-latin-400-normal.woff2", "400 700"),
  "13-riot": () => FONTS["04-headline"](),
  "14-astrolabe": () => font("Marcellus", "marcellus-latin-400-normal.woff2", 400),
  "15-umbra": () => font("Red Hat", "red-hat-display-latin-wght-normal.woff2", "300 900"),
  "16-patch": () => font("B612", "b612-latin-400-normal.woff2", 400) + font("B612", "b612-latin-700-normal.woff2", 700),
  "17-pond": () => font("Kaisei", "kaisei-tokumin-latin-500-normal.woff2", 500) + font("Kaisei", "kaisei-tokumin-latin-700-normal.woff2", 700),
  "18-draft": () => font("Share Tech", "share-tech-latin-400-normal.woff2", "400 700"),
  "19-mobile": () => font("Jost", "jost-latin-wght-normal.woff2", "100 900"),
  "20-stitch": () => font("Grandstander", "grandstander-latin-wght-normal.woff2", "100 900"),
  "06-ferro": () => font("Rubik", "rubik-latin-wght-normal.woff2", "300 900"),
};
const names = readdirSync(src).filter((f) => /^\d\d-[a-z]+\.js$/.test(f)).map((f) => f.slice(0, -3)).sort();
for (const n of names) {
  const late = n > "07"; // second round: shared Settings pages
  const own = existsSync(join(src, n + ".room.js"));
  const js = (late ? read("pages.js") : "") + (n > "15" ? read("round3.js") : "") + read(n + ".js") + (own ? read("studio.js") + read(n + ".room.js") : ""), css = (late ? read("pages.css") : "") + read(n + ".css") + (own ? read("studio.css") + read(n + ".room.css") : ""), used = {};
  for (const [, w] of (core + js).matchAll(/"([A-Z][A-Za-z0-9]*)"/g)) if (await iconFor(w)) used[w] = icons[w];
  const title = /no: "\d\d", name: "([^"]+)"/.exec(js)[1];
  writeFileSync(join(out, n + ".html"), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n.slice(0, 2)} ${title}, a look for FlickWheel</title>
<!-- Built from src/ by src/build.mjs. Icons: Lucide (ISC). Embedded fonts: SIL Open Font License. -->
<style>${FONTS[n]?.() ?? ""}
${read("shell.css")}
${css}</style></head><body>
<script>const ICONS=${JSON.stringify(used)};
${js}
${core}</script></body></html>
`);
  console.log(n, Object.keys(used).length, "icons");
}
