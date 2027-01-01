// The name and icon come from brand/. This makes what is derived from them:  npm run brand
// (assets/icon.ico, assets/icon.png, README.md and docs/*.md). Needs Microsoft Edge to draw the icon.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { howtoPage } from "./howto/docs.mjs";
import { launch } from "./howto/browser.mjs";

const root = resolve(import.meta.dirname, ".."), read = (f) => readFileSync(resolve(root, f), "utf8");
export const brand = JSON.parse(read("brand/brand.json"));
/** The same rule as Brand.InstallerOf in C#. */
export const installerOf = (name) => `${name.replaceAll(" ", "-")}-setup.exe`;
export const fill = (text) => text.replaceAll("{{name}}", brand.name).replaceAll("{{command}}", brand.command)
  .replaceAll("{{installer}}", installerOf(brand.name)).replaceAll("{{repository}}", brand.repository).replaceAll("{{variable}}", brand.name.toUpperCase().replace(/[^A-Z0-9]/g, "_") + "_CONFIG_DIR");

/** Every generated text: file name to content. */
export function pages() {
  const made = (from) => fill(read(from)).replace(/\r/g, "").trimEnd() + `\n\n<!-- Made from ${from} by \`npm run brand\`. Change the text there. -->\n`;
  return {
    "README.md": made("docs/src/README.md"), "docs/GUIDE.md": made("docs/src/GUIDE.md"), "docs/AI.md": made("docs/src/AI.md"),
    ".env.example": fill(read("docs/src/env.example")).replace(/\r/g, ""),
    "docs/HOWTO.md": fill(howtoPage(JSON.parse(read("src/howto/guides.json")))),
  };
}

async function icons() {
  const sizes = [16, 20, 24, 32, 40, 48, 64, 256], edge = await launch(300, 300);
  try {
    const p = await edge.page();
    const draw = async (size) => Buffer.from(await p.js(`const i=new Image();i.src="data:image/svg+xml;base64,${Buffer.from(read("brand/icon.svg")).toString("base64")}";i.width=i.height=${size};await i.decode();
      const c=document.createElement("canvas");c.width=c.height=${size};c.getContext("2d").drawImage(i,0,0,${size},${size});return c.toDataURL("image/png").split(",")[1]`), "base64");
    const pics = [];
    for (const s of sizes) pics.push(await draw(s));
    const head = Buffer.alloc(6 + 16 * sizes.length);
    head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
    let at = head.length;
    sizes.forEach((s, i) => {
      const o = 6 + 16 * i;
      head[o] = head[o + 1] = s % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
      head.writeUInt32LE(pics[i].length, o + 8); head.writeUInt32LE(at, o + 12);
      at += pics[i].length;
    });
    writeFileSync(resolve(root, "assets/icon.ico"), Buffer.concat([head, ...pics]));
    writeFileSync(resolve(root, "assets/icon.png"), await draw(512));
  } finally { await edge.close(); }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  if (brand.name.toLowerCase() === brand.command.toLowerCase()) throw new Error("brand.json: name and command need different names, both become an .exe in the same folder");
  for (const [file, text] of Object.entries(pages())) writeFileSync(resolve(root, file), text);
  await icons();
  console.log(`${brand.name}: icon, README.md and docs are up to date`);
}
