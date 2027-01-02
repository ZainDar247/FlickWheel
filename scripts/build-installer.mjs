// Builds the installer in dist/: one file that carries the app with everything it needs, so the target PC
// needs neither .NET nor Node. Usage: npm run installer   (needs Inno Setup: winget install JRSoftware.InnoSetup)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { brand, installerOf } from "./brand.mjs";
import { notices } from "./notices.mjs";

const root = resolve(import.meta.dirname, "..");
const appDir = resolve(root, "build/app");
const { version } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));

const fail = (text) => { console.error("\n" + text); process.exit(1); };
function run(label, cmd, args, shell = false) {
  console.log(`\n> ${label}`);
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", shell });
  if (r.error || r.status !== 0) fail(`${label} failed. ${r.error?.message ?? ""}`);
}

const { LOCALAPPDATA = "", ProgramFiles = "" } = process.env;
const iscc = [process.env.ISCC, ...[join(LOCALAPPDATA, "Programs"), process.env["ProgramFiles(x86)"] ?? "", ProgramFiles]
  .flatMap((d) => ["Inno Setup 7", "Inno Setup 6"].map((v) => join(d, v, "ISCC.exe")))].find((p) => p && existsSync(p));
if (!iscc) fail("Inno Setup is needed to build the installer. Install it with:\n  winget install JRSoftware.InnoSetup");

rmSync(appDir, { recursive: true, force: true });
run("Apply the name and icon", "node", ["scripts/brand.mjs"]);
run("Build the UI", "npm run build", [], true);
run("Publish the app with .NET inside", "dotnet", ["publish", "app/Launcher.App", "-c", "Release", "-r", "win-x64", "--self-contained", "true",
  "-p:DebugType=none", "-o", appDir, "-nologo", "-v", "q"]);
for (const f of [`${brand.name}.exe`, `${brand.command}.exe`, "coreclr.dll", "wwwroot/ui/app.js"])
  if (!existsSync(join(appDir, f))) fail(`${f} is missing from ${appDir}`);

writeFileSync(join(appDir, "THIRD-PARTY-NOTICES.txt"), notices(appDir, brand.name).replace(/\n/g, "\r\n"));
if (!existsSync(join(appDir, "LICENSE.txt"))) fail(`LICENSE.txt is missing from ${appDir}`);

// what the installer has to know about the names, now and before
const q = (s) => s.replaceAll("'", "''"), { names, commands, files: others } = brand.former;
const inUse = (list) => list.map((n) => `IsInUse(Dir + '\\${q(n)}.exe')`).join(" or ");
const files = [
  ...names.flatMap((n) => [".exe", ".dll", ".deps.json", ".runtimeconfig.json"].map((x) => `{app}\\${n}${x}`)),
  ...others.map((f) => `{app}\\${f}`),
  ...commands.flatMap((c) => [".exe", ".dll", ".deps.json", ".runtimeconfig.json"].map((x) => `{app}\\${c}${x}`)),
  ...names.flatMap((n) => [`{userprograms}\\${n}.lnk`, `{userdesktop}\\${n}.lnk`]),
];
const define = (name, lines) => `#define ${name} ` + (lines.length ? lines.map((l) => `"${l.replaceAll('"', '""')}"`).join(" + NewLine + \\\n  ") : '""');
mkdirSync(resolve(root, "build"), { recursive: true });
writeFileSync(resolve(root, "build/brand.iss"), "\ufeff" + [
  define("AppName", [brand.name]), define("AppCommand", [brand.command]), define("CommandExe", [`${brand.command}.exe`]),
  define("InstallerName", [installerOf(brand.name).slice(0, -4)]), define("Repository", [brand.repository]),
  define("AppInUse", [inUse([brand.name, ...names])]), define("CommandInUse", [inUse([brand.command, ...commands])]),
  define("QuitFormer", commands.map((c) => `  else if FileExists(Dir + '\\${q(c)}.exe') then Exec(Dir + '\\${q(c)}.exe', 'app quit', Dir, SW_HIDE, ewWaitUntilTerminated, Code)`)),
  define("StartupEntry", [[brand.name, ...names].map((n) => `RegQueryStringValue(HKCU, RunKey, '${q(n)}', Value)`).join(" or ")]),
  define("FormerFolder", [names.map((n) => `(CompareText(Dir, ExpandConstant('{localappdata}\\Programs\\${q(n)}')) = 0)`).join(" or ")]),
  define("FormerFiles", files.map((f) => `Type: files; Name: "${f}"`)),
].join("\r\n") + "\r\n");
run("Build the installer", iscc, ["/Qp", `/DAppVersion=${version}`, `/DAppDir=${appDir}`, resolve(root, "installer/setup.iss")]);

const exe = resolve(root, "dist", installerOf(brand.name));
console.log(`\nDone: ${exe} (${Math.round(statSync(exe).size / 1048576)} MB)`);
