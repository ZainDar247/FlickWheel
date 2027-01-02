import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { bridge, type OpenPayload } from "../lib/bridge";
import { clamp } from "../lib/geometry";
import { resolveBehavior, type Config } from "../lib/types";
import type { LookId } from "../lib/looks";
import { CAPACITY } from "../looks/engine";
import { dress, mount, type Ring } from "../looks/LookRing";

/** The full-screen window with one of the drawn looks in it. */
export function LookOverlay({ look, cfg, cfgError }: { look: LookId; cfg: Config; cfgError: string | null }) {
  const stage = useRef<HTMLDivElement>(null), ring = useRef<Ring>(undefined), latest = useRef(cfg);
  latest.current = cfg;
  const [problem, setProblem] = useState<{ text: string; x: number; y: number; below: boolean } | null>(null);
  const [search, setSearch] = useState<{ text: string; count: number; where: string[]; x: number; y: number } | null>(null);
  const [shown, setShown] = useState(!bridge.native);

  useEffect(() => {
    const root = stage.current!;
    const r = mount(root, look, {
      warp: (x, y) => {
        if (!bridge.canWarp || !resolveBehavior(latest.current).warpCursor) return false;
        bridge.warpCursor(x, y).catch(() => {});
        return true;
      },
      onRun: (n) => bridge.runNode(n.id, r.engine.linger).catch((e) => r.engine.fail(e instanceof Error ? e.message : String(e), n)),
      onSettings: () => { bridge.openSettings().catch(() => {}); },
      onClose: () => { bridge.closeOverlay().catch(() => {}); },
      onSearch: (s) => {
        if (!s) return setSearch(null);
        const { cx, cy, scale, D } = r.engine, out = (D.extent + (look === "pebble" ? 58 : 0)) * scale + 12, h = root.clientHeight; // the name grows out of the pebble
        setSearch({ ...s, x: clamp(cx, 190, Math.max(190, root.clientWidth - 190)), y: cy - out - 46 > 6 ? cy - out - 46 : Math.min(h - 52, cy + out) });
      },
      onProblem: (text) => {
        if (!text) return setProblem(null);
        const { cx, cy, scale, D } = r.engine, h = root.clientHeight, out = D.extent * scale + 14, below = cy + out + 70 < h;
        setProblem({ text, x: clamp(cx, 230, Math.max(230, root.clientWidth - 230)), y: below ? cy + out : h - cy + out, below });
      },
    });
    ring.current = r;
    dress(r, latest.current);

    let fallback: number | undefined;
    const open = (p: OpenPayload) => {
      // the page may not have been resized yet, so take the size from the message
      root.style.width = `${p.w}px`; root.style.height = `${p.h}px`;
      dress(r, latest.current);
      r.pictures.recheck();
      r.engine.hold(); // the window is still off-screen: start the animation when it can be seen
      r.engine.openAt(p.x, p.y);
      r.engine.held = !!p.held;
      setShown(true);
      const go = () => { window.clearTimeout(fallback); r.engine.release(); };
      fallback = window.setTimeout(go, 500);
      // the window is revealed only once there is something to show: no flash of an empty one
      requestAnimationFrame(() => requestAnimationFrame(() => { bridge.overlayReady().then(go, go); }));
    };
    const key = (e: KeyboardEvent) => r.engine.key(e);
    window.addEventListener("keydown", key);
    const offs = [
      bridge.on<OpenPayload>("menu:open", open),
      bridge.on("menu:letgo", () => r.engine.letGo()),
      bridge.on("menu:close", () => { r.engine.hide(); setShown(false); setProblem(null); setSearch(null); }),
    ];
    if (!bridge.native) {
      // plain browser: there is no shortcut, so show it at once, and again with a click
      const at = (x: number, y: number) => open({ x, y, w: innerWidth, h: innerHeight });
      at(innerWidth / 2, innerHeight / 2);
      root.addEventListener("pointerup", (e) => { if (!r.engine.isOpen && performance.now() - closedAt > 400) at(e.clientX, e.clientY); });
    }
    let closedAt = 0;
    const offClose = bridge.on("menu:close", () => { closedAt = performance.now(); });
    return () => {
      window.clearTimeout(fallback);
      window.removeEventListener("keydown", key);
      for (const o of [...offs, offClose]) o.then((f) => f());
      r.engine.destroy();
      ring.current = undefined;
    };
  }, [look]);

  useEffect(() => { if (ring.current) { dress(ring.current, cfg); ring.current.engine.refresh(); } }, [cfg]);

  return (
    <div className="overlay">
      <div ref={stage} className="look look-stage" />
      {search && (
        <div className="overlay-search" role="status" data-none={search.count ? undefined : ""} style={{ left: search.x, top: search.y }}>
          <Search size={15} aria-hidden="true" /><b>{search.text}</b><span>{!search.count ? "Nothing found" : search.where.length ? `in ${search.where.join(" › ")}` : search.count === 1 ? "1 found" : `${search.count === CAPACITY ? "first " : ""}${search.count} found`}</span>
        </div>
      )}
      {problem && <div className="overlay-problem" role="alert" style={{ left: problem.x, ...(problem.below ? { top: problem.y } : { bottom: problem.y }) }}>{problem.text}</div>}
      {shown && cfgError && <div className="overlay-warn">Config problem: {cfgError}</div>}
    </div>
  );
}
