// Builds dist/productivity.larp-setup.exe: one file that carries the app with everything it needs, so the target PC
// needs neither .NET nor Node. Usage: npm run installer   (needs Inno Setup: winget install JRSoftware.InnoSetup)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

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
run("Build the UI", "npm run build", [], true);
run("Publish the app with .NET inside", "dotnet", ["publish", "app/Larp.App", "-c", "Release", "-r", "win-x64", "--self-contained", "true",
  "-p:DebugType=none", "-o", appDir, "-nologo", "-v", "q"]);
for (const f of ["productivity.larp.exe", "larp.exe", "coreclr.dll", "wwwroot/ui/app.js"])
  if (!existsSync(join(appDir, f))) fail(`${f} is missing from ${appDir}`);
run("Build the installer", iscc, ["/Qp", `/DAppVersion=${version}`, `/DAppDir=${appDir}`, resolve(root, "installer/larp.iss")]);

const exe = resolve(root, "dist/productivity.larp-setup.exe");
console.log(`\nDone: ${exe} (${Math.round(statSync(exe).size / 1048576)} MB)`);
