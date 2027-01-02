import { useEffect, useState } from "react";
import { bridge } from "../lib/bridge";
import { parseConfig, resolveTheme, type Config } from "../lib/types";
import { LookOverlay } from "./LookOverlay";

/** Picks the look from the configuration. It can change at any time: the next opening uses the new one. */
export function OverlayApp() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const load = async () => {
      const p = await bridge.getConfig(true), r = parseConfig(p.raw);
      if (r.ok) setCfg(r.config);
      setError(r.ok ? p.error : r.error);
    };
    load();
    const off = bridge.on("config:changed", () => { load(); });
    const practice = bridge.on("practice:changed", () => { load(); });
    return () => { off.then((f) => f()); practice.then((f) => f()); };
  }, []);
  // the ring (a child) has added its listeners by now
  const settled = !!cfg || !!error;
  useEffect(() => { if (settled) bridge.overlayListening().catch(() => {}); }, [settled]);
  if (!cfg) return error ? <div className="overlay-error">{error}</div> : null;
  const { look } = resolveTheme(cfg);
  return <LookOverlay key={look} look={look} cfg={cfg} cfgError={error} />;
}
