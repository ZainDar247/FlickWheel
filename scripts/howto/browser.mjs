// A hidden Microsoft Edge with a throw-away profile, driven over its debugging port. No dependencies.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Pages are exactly `width` x `height`, drawn with `scale` real pixels for each. */
export async function launch(width = 960, height = 600, scale = 1) {
  const exe = [process.env.EDGE, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find((p) => p && existsSync(p));
  if (!exe) throw new Error("Microsoft Edge was not found; set EDGE to msedge.exe");
  const dir = mkdtempSync(join(tmpdir(), "launcher-howto-"));
  const proc = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--test-type", "--disable-infobars", "--disable-extensions", "--hide-scrollbars", `--force-device-scale-factor=${scale}`, `--window-size=${width + 200},${height + 300}`, "--force-color-profile=srgb",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });
  let port;
  for (let i = 0; i < 150 && !port; i++) { await wait(100); try { port = readFileSync(join(dir, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { /* not up yet */ } }
  if (!port) { proc.kill(); throw new Error("Edge did not start"); }

  async function page() {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0;
    const waiting = new Map(), on = {}, errors = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { const { ok, no } = waiting.get(d.id); waiting.delete(d.id); if (d.error) no(new Error(d.error.message)); else ok(d.result); return; }
      if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
      on[d.method]?.(d.params);
    };
    const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
    const js = async (body) => {
      const r = await send("Runtime.evaluate", { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await send("Runtime.enable"); await send("Page.enable");
    /** The window has a frame: give it the size that leaves exactly the page that was asked for. */
    const fit = async () => {
      const { windowId } = await send("Browser.getWindowForTarget");
      for (let i = 0; i < 10; i++) {
        const [w, h] = await js("return [innerWidth, innerHeight]"), { bounds } = await send("Browser.getWindowBounds", { windowId });
        if (w === width && h === height) return;
        await send("Browser.setWindowBounds", { windowId, bounds: { width: bounds.width + width - w, height: bounds.height + height - h } });
        await wait(300);
      }
      throw new Error("the window could not be given the right size");
    };
    return { send, js, on, errors, fit };
  }
  return { page, close: async () => { const gone = new Promise((r) => proc.once("exit", r)); proc.kill(); await Promise.race([gone, wait(3000)]); await wait(300); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Windows cleans up its temp folder */ } } };
}
