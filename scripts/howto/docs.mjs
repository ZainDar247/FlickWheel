// Writes docs/HOWTO.md from src/howto/guides.json:  npm run howto:docs   (a test checks that it is up to date)
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../.."), TAB = { menu: "Menu", trigger: "Trigger", appearance: "Appearance", behavior: "Behaviour", advanced: "Advanced" };
const anchor = (t) => t.toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s/g, "-");

export function howtoPage(guides) {
  const out = [
    "# How-to guides", "",
    "Short guides with a video for the things people do most. In the app they are behind the **?** of every Settings page,",
    "and `larp howto` shows them in a terminal. For everything else see the [complete guide](GUIDE.md).", "",
    "<!-- Made from src/howto/guides.json by `npm run howto:docs`. Change the texts there. -->", "",
  ];
  for (const [tab, name] of Object.entries(TAB)) {
    const mine = guides.filter((g) => g.tab === tab);
    if (mine.length) out.push(`**${name}:** ${mine.map((g) => `[${g.title}](#${anchor(g.title)})`).join(" · ")}`, "");
  }
  for (const g of guides) {
    out.push(`## ${g.title}`, "", g.summary, "", `[![Watch: ${g.title}](../public/howto/${g.id}.jpg)](../public/howto/${g.id}.webm)`, "");
    g.steps.forEach((s, i) => out.push(`${i + 1}. ${s}`));
    out.push("", "With the command line:", "", "```powershell", ...g.commands, "```", "");
    if (g.more) out.push(`More about this: [the complete guide](GUIDE.md#${g.more}).`, "");
  }
  return out.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  writeFileSync(resolve(root, "docs/HOWTO.md"), howtoPage(JSON.parse(readFileSync(resolve(root, "src/howto/guides.json"), "utf8"))));
  console.log("docs/HOWTO.md written");
}
