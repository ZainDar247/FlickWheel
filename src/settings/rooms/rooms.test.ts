import { describe, expect, it } from "vitest";
import { LOOKS } from "../../lib/looks";
import type { NodeT } from "../../lib/types";
import skins from "../skins.css?raw";
import css from "./rooms.css?raw";
import { hang } from "./hang";
import { unfold } from "./starmap";

describe("rooms", () => {
  it("has the colours of the Settings window for every look, dark and light", () => {
    for (const l of LOOKS.filter((l) => l.id !== "quiet")) expect(skins).toContain(`data-settings-look="${l.id}"`);
    for (const id of ["pebble", "rose", "departures", "quest", "riot", "astrolabe", "umbra", "patch", "pond", "draft", "mobile", "stitch"]) {
      expect(skins).toContain(`:root[data-settings-look="${id}"] {`);
      expect(skins).toContain(`:root[data-settings-look="${id}"][data-theme="light"] {`);
      expect(skins).toContain(`.swatches[data-skin="${id}"]`);
    }
  });
  it("keeps every rule inside its room, so the other designs stay as they are", () => {
    const flat = css.slice(css.indexOf("= Pebble =")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^}]*\})*[^}]*\}/g, "");
    for (const m of flat.matchAll(/([^{}]+)\{[^{}]*\}/g)) expect(m[1]).toMatch(/\.(pr|rr|dr|qr|rz|ar|ur|pq|pw|dq|mq|sq|rm)\b/);
  });
  it("never sets the width of the letters next to the font shorthand", () => {
    for (const m of (css + skins).matchAll(/\{([^{}]*)\}/g)) if (/font-stretch:/.test(m[1])) expect(m[1]).not.toMatch(/(^|[\s;])font:/);
  });
  it("puts every item on the star map once, apart from the others", () => {
    const leaf = (id: string): NodeT => ({ id, label: id }), kids = (p: string, n: number) => Array.from({ length: n }, (_, i) => leaf(p + i));
    const menu: NodeT[] = [...kids("a", 7), { id: "f", label: "f", children: [...kids("b", 6), { id: "g", label: "g", children: kids("c", 4) }] }], folded = unfold(menu, new Set()), stars = unfold(menu, new Set(["f", "g"]));
    expect(folded.map((s) => s.n.id)).toEqual(menu.map((n) => n.id));
    expect(stars).toHaveLength(19);
    expect(new Set(stars.map((s) => s.n.id)).size).toBe(19);
    for (const s of stars) for (const t of stars) if (s !== t) expect(Math.hypot(s.x - t.x, s.y - t.y)).toBeGreaterThan(30);
    expect(unfold([], new Set())).toEqual([]);
  });
  it("hangs every item once in the Mobile, side by side and inside the wall", () => {
    const leaf = (id: string): NodeT => ({ id, label: id }), menu: NodeT[] = [leaf("a"), { id: "f", children: [leaf("b"), { id: "g", children: [leaf("c"), leaf("d")] }, leaf("e")] }, leaf("h"), { id: "i", children: [] }, ...Array.from({ length: 14 }, (_, i) => leaf("x" + i))];
    const { arms, w, h } = hang(menu, 860, new Set(["f", "g"])), all = arms.flatMap((a) => a.at);
    expect(all.map((q) => q.n.id).sort()).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "i", ...Array.from({ length: 14 }, (_, i) => "x" + i)].sort());
    for (const a of arms) a.at.slice(1).forEach((q, i) => expect(q.x - a.at[i].x).toBeGreaterThan(30));
    for (const q of all) { expect(q.x).toBeGreaterThan(20); expect(q.x).toBeLessThan(w - 20); }
    expect(w).toBe(860); // a full ring still fits
    expect(h).toBeGreaterThan(300);
    expect(hang(menu, 860, new Set()).arms).toHaveLength(1); // nothing chosen: only the ring
    expect(hang([], 860, new Set()).arms).toHaveLength(1);
  });
});
