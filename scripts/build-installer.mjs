// Builds the installer in dist/: one file that carries the app with everything it needs, so the target PC
// needs neither .NET nor Node. Usage: npm run installer   (needs Inno Setup: winget install JRSoftware.InnoSetup)
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { brand, installerOf } from "./brand.mjs";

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
run("Publish the app with .NET inside", "dotnet", ["publish", "app/Larp.App", "-c", "Release", "-r", "win-x64", "--self-contained", "true",
  "-p:DebugType=none", "-o", appDir, "-nologo", "-v", "q"]);
for (const f of [`${brand.name}.exe`, ...[brand.command, ...brand.former.commands].map((c) => `${c}.exe`), "coreclr.dll", "wwwroot/ui/app.js"])
  if (!existsSync(join(appDir, f))) fail(`${f} is missing from ${appDir}`);

// what the installer has to know about the names, now and before
const q = (s) => s.replaceAll("'", "''"), { names, commands } = brand.former;
const inUse = (list) => list.map((n) => `IsInUse(Dir + '\\${q(n)}.exe')`).join(" or ");
const files = [
  ...names.flatMap((n) => [".exe", ".dll", ".deps.json", ".runtimeconfig.json"].map((x) => `{app}\\${n}${x}`)),
  ...commands.flatMap((c) => [".dll", ".deps.json", ".runtimeconfig.json"].map((x) => `{app}\\${c}${x}`)),
  ...names.flatMap((n) => [`{userprograms}\\${n}.lnk`, `{userdesktop}\\${n}.lnk`]),
];
const define = (name, lines) => `#define ${name} ` + (lines.length ? lines.map((l) => `"${l.replaceAll('"', '""')}"`).join(" + NewLine + \\\n  ") : '""');
mkdirSync(resolve(root, "build"), { recursive: true });
writeFileSync(resolve(root, "build/brand.iss"), "\ufeff" + [
  define("AppName", [brand.name]), define("AppCommand", [brand.command]), define("CommandExe", [`${brand.command}.exe`]),
  define("InstallerName", [installerOf(brand.name).slice(0, -4)]), define("Repository", [brand.repository]),
  define("AppInUse", [inUse([brand.name, ...names])]), define("CommandInUse", [inUse([brand.command, ...commands])]),
  define("QuitFormer", commands.map((c) => `  else if FileExists(Dir + '\\${q(c)}.exe') then Exec(Dir + '\\${q(c)}.exe', 'app quit', Dir, SW_HIDE, ewWaitUntilTerminated, Code)`)),
  define("FormerFiles", files.map((f) => `Type: files; Name: "${f}"`)),
].join("\r\n") + "\r\n");
run("Build the installer", iscc, ["/Qp", `/DAppVersion=${version}`, `/DAppDir=${appDir}`, resolve(root, "installer/larp.iss")]);

const exe = resolve(root, "dist", installerOf(brand.name));
console.log(`\nDone: ${exe} (${Math.round(statSync(exe).size / 1048576)} MB)`);
// copies from before 0.3.0 only look for the name they had themselves; later ones take any "-setup.exe"
const old = installerOf("productivity.larp");
if (installerOf(brand.name) !== old) {
  copyFileSync(exe, resolve(root, "dist", old));
  console.log(`The same for older copies: dist/${old}. Attach both to the release.`);
}
