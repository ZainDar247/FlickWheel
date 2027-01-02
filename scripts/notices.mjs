// The licences of everything that is inside the released app, in one text: they ask for their notices to come along.
// The typefaces have a file of their own (src/looks/fonts/OFL.txt). Used by build-installer.mjs.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, ".."), nuget = process.env.NUGET_PACKAGES ?? join(homedir(), ".nuget/packages");
const read = (dir, part) => {
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.toLowerCase().startsWith(part)) : [];
  if (!files.length) throw new Error(`no ${part} text in ${dir}`);
  return files.map((f) => readFileSync(join(dir, f), "utf8").replace(/^\ufeff/, "").replace(/\r\n/g, "\n").trim()).join("\n\n");
};

/** `appDir`: the published app, which says which .NET it carries. */
export function notices(appDir, name) {
  const parts = [], add = (title, text) => parts.push(`${"=".repeat(78)}\n${title}\n${"=".repeat(78)}\n\n${text}`);
  // the packages that end up in app.js: the dependencies of package.json and what those need themselves
  const seen = new Set(), walk = (names) => { for (const n of names) { if (seen.has(n)) continue; seen.add(n); const dir = join(root, "node_modules", n), p = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")); add(`${p.name} ${p.version} (${p.license})`, read(dir, "license")); walk(Object.keys(p.dependencies ?? {})); } };
  walk(Object.keys(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).dependencies));
  const webview = /WebView2" Version="([^"]+)"/.exec(readFileSync(join(root, "app/Launcher.App/Launcher.App.csproj"), "utf8"))[1];
  add(`Microsoft.Web.WebView2 ${webview}`, read(join(nuget, "microsoft.web.webview2", webview), "license"));
  const config = JSON.parse(readFileSync(join(appDir, `${name}.runtimeconfig.json`), "utf8")).runtimeOptions;
  for (const f of config.includedFrameworks) {
    const dir = join(nuget, `${f.name.toLowerCase()}.runtime.win-x64`, f.version);
    add(`${f.name} ${f.version} (.NET)`, read(dir, "license") + (readdirSync(dir).some((n) => /^third-party-notices/i.test(n)) ? "\n\n" + read(dir, "third-party-notices") : ""));
  }
  return `${name} is free software under the GNU General Public License, version 3 (see LICENSE.txt).\nIt contains the following software of others, each under its own licence.\nThe licences of the typefaces are in FONT-LICENSES.txt.\n\n${parts.join("\n\n\n")}\n`;
}
