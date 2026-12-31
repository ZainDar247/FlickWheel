import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { bridge, type UpdateState } from "../lib/bridge";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useUpdate(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null);
  useEffect(() => {
    let news = false; // an event may overtake the first answer
    const off = bridge.on<UpdateState>("update:changed", (s) => { news = true; setState(s); });
    bridge.getUpdate().then((s) => { if (!news) setState(s); }).catch(() => {});
    return () => { off.then((f) => f()); };
  }, []);
  return state;
}

/** Shown at the top of Settings while a newer version is waiting. */
export function UpdateBanner({ state, dirty }: { state: UpdateState | null; dirty: boolean }) {
  if (!state?.available || !state.installed) return null;
  const install = () => {
    if (dirty && !confirm("You have unsaved changes, and updating closes this window. Update anyway and lose them?")) return;
    bridge.installUpdate().catch(() => { /* the reason arrives with the new state */ });
  };
  return (
    <div className={"banner row between " + (state.error ? "err" : "info")}>
      <span role="status">
        {state.installing ? <>Getting version {state.available}: {state.percent}%. The app restarts by itself.</>
          : state.error ? <>Updating to version {state.available} failed: {state.error}</>
          : <>Version <b>{state.available}</b> is available. You have {state.current}. Your menu is kept.</>}
      </span>
      {!state.installing && <button type="button" className="btn primary" onClick={install}><Download size={14} /> {state.error ? "Try again" : "Update"}</button>}
    </div>
  );
}

/** The Behaviour tab's part. The daily check is an ordinary setting; "Check now" works right away. */
export function UpdateSettings({ state, on, setOn }: { state: UpdateState | null; on: boolean; setOn: (on: boolean) => void }) {
  const [result, setResult] = useState<string | null>(null);
  if (!state) return null;
  const check = () => {
    setResult("Checking…");
    bridge.checkUpdate().then((s) => setResult(
      !s.available ? "You have the newest version."
        : s.installed ? `Version ${s.available} is available: use Update at the top.`
        : `Version ${s.available} is available. This copy was built from the source code: get the newer source and run start.cmd.`,
    )).catch((e) => setResult(message(e)));
  };
  return (
    <>
      <h4>Updates</h4>
      {state.installed && (
        <label className="check">
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
          Look for a new version once a day
        </label>
      )}
      <div className="row">
        <button type="button" className="btn" disabled={state.installing || result === "Checking…"} onClick={check}>Check now</button>
        <span className="muted small" role="status">{result ?? `This is version ${state.current}.`}</span>
      </div>
      <p className="muted small">New versions come from the project's GitHub page. Nothing is installed until you choose Update.</p>
    </>
  );
}
