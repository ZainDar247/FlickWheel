import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { bridge, type Light, type OpenPayload } from "../lib/bridge";
import { clamp } from "../lib/geometry";
import { menuFor, wayFor } from "../lib/programs";
import { resolveBehavior, type Config } from "../lib/types";
import type { LookId } from "../lib/looks";
import { CAPACITY } from "../looks/engine";
import { pol, textW } from "../looks/kit";
import { dress, mount, type Ring } from "../looks/LookRing";

/** The widest a tag may be. */
const TAG = 190;

/** The full-screen window with one of the drawn looks in it. */
export function LookOverlay({ look, cfg, cfgError }: { look: LookId; cfg: Config; cfgError: string | null }) {
  const stage = useRef<HTMLDivElement>(null), ring = useRef<Ring>(undefined), latest = useRef(cfg), app = useRef<string | null>(null); // the program the ring was opened in
  latest.current = cfg;
  const here = () => ({ ...latest.current, menu: menuFor(latest.current.menu, app.current) });
  const [problem, setProblem] = useState<{ text: string; x: number; y: number; below: boolean } | null>(null);
  const [search, setSearch] = useState<{ text: string; count: number; where: string[]; x: number; y: number; tags: { text: string; name?: string; on: boolean; x: number; y: number }[] } | null>(null);
  const [shown, setShown] = useState(!bridge.native);

  useEffect(() => {
    const root = stage.current!;
    let warned = "", eye: number | undefined;
    const asked = new Set<string>();
    const r = mount(root, look, {
      warp: (x, y) => {
        if (!bridge.canWarp || !resolveBehavior(latest.current).warpCursor) return false;
        bridge.warpCursor(x, y).catch(() => {});
        return true;
      },
      onRun: (n) => {
        // a server that doesn't answer: say so before Windows makes you wait for its own message; the second time it goes ahead
        if (r.engine.lights[n.id] === "red" && warned !== n.id) { warned = n.id; window.setTimeout(() => r.engine.fail("The server doesn’t answer pings. Is it on, and is your VPN connected? Choose it again to try anyway.", n), 60); return; }
        bridge.runNode(n.id, r.engine.linger).catch((e) => r.engine.fail(e instanceof Error ? e.message : String(e), n));
      },
      onSettings: () => { bridge.openSettings().catch(() => {}); },
      onClose: () => { bridge.closeOverlay().catch(() => {}); },
      onSearch: (s) => {
        if (!s) return setSearch(null);
        const { cx, cy, scale, D } = r.engine, out = (D.extent + (look === "pebble" ? 58 : 0)) * scale + 12, h = root.clientHeight; // the name grows out of the pebble
        // next to each item that isn't the only one with its name, just outside the ring, and always on the screen
        const nameless = look === "headline" || look === "pebble" || s.count > 9, r0 = (D.rim ?? D.extent) * scale + (look === "pebble" && s.count > 6 ? 66 : 8), // around the name that grows out of the pebble
           font = '600 12.5px "Segoe UI"';
        const tags = s.tags.filter((t) => !(look === "pebble" && t.on)).map((t) => { // the marked one's name has grown out of the pebble there
          const name = nameless ? t.name : undefined, wide = Math.min(TAG, textW(t.text, font) + (name ? textW(name, font) + 8 : 0) + 20), [dx, dy] = pol(1, t.angle);
          const x = cx + dx * r0 + (dx * wide) / 2, y = cy + dy * r0 + dy * 13;
          return { text: t.text, name, on: t.on, x: clamp(x, wide / 2 + 6, Math.max(wide / 2 + 6, root.clientWidth - wide / 2 - 6)), y: clamp(y, 18, h - 18) };
        });
        const above = cy - out - 46 - (tags.length ? 30 : 0);
        setSearch({ ...s, tags, x: clamp(cx, 190, Math.max(190, root.clientWidth - 190)), y: above > 6 ? above : Math.min(h - 52, cy + out + (tags.length ? 30 : 0)) });
      },
      onProblem: (text) => {
        if (!text) return setProblem(null);
        const { cx, cy, scale, D } = r.engine, h = root.clientHeight, out = D.extent * scale + 14, below = cy + out + 70 < h;
        setProblem({ text, x: clamp(cx, 230, Math.max(230, root.clientWidth - 230)), y: below ? cy + out : h - cy + out, below });
      },
    });
    ring.current = r;
    dress(r, here());

    let fallback: number | undefined;
    const open = (p: OpenPayload) => {
      // the page may not have been resized yet, so take the size from the message
      root.style.width = `${p.w}px`; root.style.height = `${p.h}px`;
      app.current = p.app ?? null;
      dress(r, here());
      r.pictures.recheck();
      r.engine.hold(); // the window is still off-screen: start the animation when it can be seen
      r.engine.openAt(p.x, p.y, wayFor(r.engine.menu, app.current));
      r.engine.held = !!p.held;
      warned = "";
      if (resolveBehavior(latest.current).serverLights) {
        bridge.servers().then((l) => r.engine.setLights(l, true)).catch(() => {}); // what is known already
        // look only at the servers whose lights are on the screen, and not when the ring is just passed through
        asked.clear(); window.clearInterval(eye);
        eye = window.setInterval(() => {
          if (!r.engine.isOpen) return window.clearInterval(eye);
          const seen = [...root.querySelectorAll<SVGElement>('[data-light][data-is="grey"]')].map((c) => c.dataset.light!).filter((id) => !asked.has(id));
          if (!seen.length) return;
          for (const id of seen) asked.add(id);
          // a fast server may have answered before this reply arrives: grey never replaces a colour
          bridge.servers(seen).then((l) => r.engine.setLights(Object.fromEntries(Object.entries(l).filter(([, v]) => v !== "grey")))).catch(() => {});
        }, 400);
      } else r.engine.lights = {};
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
      bridge.on<Record<string, Light>>("servers:light", (l) => r.engine.setLights(l)),
      bridge.on("menu:letgo", () => r.engine.letGo()),
      bridge.on("menu:close", () => { window.clearInterval(eye); r.engine.hide(); setShown(false); setProblem(null); setSearch(null); }),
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
      window.clearTimeout(fallback); window.clearInterval(eye);
      window.removeEventListener("keydown", key);
      for (const o of [...offs, offClose]) o.then((f) => f());
      r.engine.destroy();
      ring.current = undefined;
    };
  }, [look]);

  useEffect(() => { if (ring.current) { dress(ring.current, here()); ring.current.engine.refresh(); } }, [cfg]);

  return (
    <div className="overlay">
      <div ref={stage} className="look look-stage" />
      {search && (
        <div className="overlay-search" role="status" data-none={search.count ? undefined : ""} style={{ left: search.x, top: search.y }}>
          <Search size={15} aria-hidden="true" /><b>{search.text}</b><span>{!search.count ? "Nothing found" : search.where.length ? `in ${search.where.join(" › ")}` : search.count === 1 ? "1 found" : `${search.count === CAPACITY ? "first " : ""}${search.count} found`}</span>
        </div>
      )}
      {search?.tags.map((t, i) => <div key={i} className="overlay-tag" aria-hidden="true" data-on={t.on || undefined} style={{ left: t.x, top: t.y, maxWidth: TAG }}>{t.name && <b>{t.name}</b>}<span>{t.text}</span></div>)}
      {problem && <div className="overlay-problem" role="alert" style={{ left: problem.x, ...(problem.below ? { top: problem.y } : { bottom: problem.y }) }}>{problem.text}</div>}
      {shown && cfgError && <div className="overlay-warn">Config problem: {cfgError}</div>}
    </div>
  );
}
