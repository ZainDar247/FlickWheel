// The text of docs/HOWTO.md, from src/howto/guides.json. `npm run brand` writes the file; a test checks that it is up to date.
const TAB = { menu: "Menu", trigger: "Trigger", appearance: "Appearance", behavior: "Behaviour", advanced: "Advanced" };
const anchor = (t) => t.toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s/g, "-");

export function howtoPage(guides) {
  const out = [
    "# How-to guides", "",
    "Short guides with a video for the things people do most. In the app they are behind the **?** of every Settings page,",
    "and `{{command}} howto` shows them in a terminal. For everything else see the [complete guide](GUIDE.md).", "",
    "<!-- Made from src/howto/guides.json by `npm run brand`. Change the texts there. -->", "",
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
