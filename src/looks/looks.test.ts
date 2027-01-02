import { icons } from "lucide-react";
import { describe, expect, it } from "vitest";
import { getLook, LOOKS } from "../lib/looks";
import { pathTo } from "../lib/treeOps";
import { buildTheme, resolveBehavior, type Config, type NodeT } from "../lib/types";
import { bandsFor } from "./fan";
import { describe as does } from "./items";
import { cutBy, esc, iconShapes, near, sector, TAU, wrapBy } from "./kit";
import css from "./looks.css?raw";
import skins from "../settings/skins.css?raw";
import { defaultFor, GROUPS, OPTIONS, optionsFor, resolveCustom } from "./options";
import { colourOf, inkOn, paintOf } from "./palette";
import { hull, thru, wrapPoints } from "./kit";

const url = (id: string, u = "https://www.example.com/x"): NodeT => ({ id, action: { type: "url", url: u } });

describe("choosing a look", () => {
  it("is quiet unless the user picked another one that exists", () => {
    expect(LOOKS[0].id).toBe("quiet");
    expect(buildTheme().look).toBe("quiet");
    for (const gone of ["classic", "pond", "draft", "stitch"]) expect(buildTheme({ look: gone, settingsLook: gone } as never)).toMatchObject({ look: "quiet", settingsLook: "quiet" }); // whoever used one gets the default
    expect(getLook("nope").id).toBe("quiet");
    expect(getLook("Fan").id).toBe("fan");
  });
  it("starts in the mode that suits the look, and the user's choice wins", () => {
    expect(buildTheme({ look: "detent" }).mode).toBe("light");
    expect(buildTheme({ look: "detent", mode: "dark" }).mode).toBe("dark");
  });
  it("the Settings window follows the ring unless it has a design of its own", () => {
    expect(buildTheme({ look: "fan" })).toMatchObject({ settingsLook: "fan", settingsMode: "light" });
    expect(buildTheme({ look: "fan", settingsLook: "ferro" })).toMatchObject({ look: "fan", mode: "light", settingsLook: "ferro", settingsMode: "dark" });
    expect(buildTheme({ look: "fan", settingsLook: "ferro", mode: "light" })).toMatchObject({ mode: "light", settingsMode: "light" });
  });
  it("the ring stays where it is unless asked otherwise", () => {
    const c = { version: 1, trigger: { type: "keyboard", shortcut: "F1" }, menu: [] } as Config;
    expect(resolveBehavior(c).moveRing).toBe(false);
    expect(resolveBehavior({ ...c, behavior: { moveRing: true } }).moveRing).toBe(true);
  });
});

it("the colours shown in Settings are the ones the looks use", () => {
  for (const l of LOOKS) if (l.accent) for (const c of Object.values(l.accent)) expect(css).toContain(`var(--user-accent, ${c})`);
});

describe("drawing tools", () => {
  it("can draw every icon that can be chosen", () => {
    const missing = Object.keys(icons).filter((n) => !iconShapes(n)?.startsWith("<"));
    expect(missing).toEqual([]);
    expect(iconShapes("NoSuchIcon")).toBeNull();
  });
  it("fits names", () => {
    const w = (s: string) => [...s].length;
    expect(wrapBy("Office server", 7, w)).toEqual(["Office", "server"]);
    expect(wrapBy("one two three four", 9, w)).toEqual(["one two", "three fo\u2026"]);
    expect(cutBy("Warehouse", 5, w)).toBe("Ware\u2026");
    expect(cutBy("\u{1F600}\u{1F600}\u{1F600}", 2, w)).toBe("\u{1F600}\u2026"); // never half an emoji
  });
  it("turns the short way round", () => expect(near(0.1, TAU - 0.1)).toBeCloseTo(TAU + 0.1));
  it("draws a full circle for a single item", () => expect(sector(50, 100, 0, TAU)).not.toContain("NaN"));
  it("keeps markup out of names", () => expect(esc(`<img src=x onerror="a('b')">&`)).toBe("&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;"));
  it("picks readable text on a colour", () => { expect(inkOn("#ffffff")).toBe("#141210"); expect(inkOn("rgb(20, 20, 60)")).toBe("#fff"); });
});

describe("what the ring says about an item", () => {
  it("names the effect, not the file path", () => {
    expect(does(url("a"))).toBe("example.com");
    expect(does(url("a", "not a url"))).toBe("Website");
    expect(does({ id: "a", action: { type: "open", path: "C:\\Work\\Plan.xlsx" } })).toBe("Opens Plan.xlsx");
    expect(does({ id: "a", action: { type: "open", path: "C:\\Apps\\Tool.exe" } })).toBe("Opens the app");
    expect(does({ id: "a" })).toBe("Not set up yet");
    expect(does({ id: "a", children: [url("b")] })).toBe("Folder, 1 item");
    expect(does({ id: "a", children: [] })).toBe("Empty folder");
  });
  it("gives every place a steady colour", () => {
    const menu = [url("a"), { id: "f", children: [url("b")] }];
    expect(colourOf(menu, "a")).toEqual(colourOf(menu, "a"));
    expect(colourOf(menu, "a")).not.toEqual(colourOf(menu, "f"));
    expect(colourOf(menu, "b")).toHaveLength(2);
  });
  it("finds the way to an item", () => {
    const menu = [{ id: "f", children: [{ id: "g", children: [url("x")] }] }, url("y")];
    expect(pathTo(menu, "x")).toEqual(["f", "g"]);
    expect(pathTo(menu, "y")).toEqual([]);
    expect(pathTo(menu, "gone")).toEqual([]);
  });
});

it("no style rule combines the font shorthand with font-stretch: the build merges them into something browsers reject", () => {
  for (const sheet of [css, skins]) for (const rule of sheet.replace(/@font-face\s*{[^}]*}/g, "").match(/{[^{}]*}/g) ?? []) expect(/\bfont:/.test(rule) && /(?<!\w)font-stretch:/.test(rule) ? rule : "").toBe("");
});

it("Fan: the outer rings use the room there is, and folders always get one", () => {
  const ends = (levels: number, room: number) => bandsFor(levels, room).map((b) => Math.round(b[1]));
  expect(ends(1, 999)).toEqual([165]);
  expect(ends(3, 999)).toEqual([165, 234, 299]);
  expect(ends(3, 282)).toHaveLength(3);
  expect(ends(3, 282)[2]).toBeLessThanOrEqual(282);
  expect(ends(3, 240)).toEqual([165, 234]);
  expect(ends(3, 100)).toEqual([165, 220]);
});

describe("customizations", () => {
  it("every option belongs to a group and has a default that is allowed, on every look", () => {
    for (const l of LOOKS) for (const o of optionsFor(l.id)) {
      expect(GROUPS.map((g) => g.id)).toContain(o.group);
      const d = defaultFor(o, l.id);
      if (o.type === "range") { expect(d, o.key).toBeGreaterThanOrEqual(o.min!); expect(d, o.key).toBeLessThanOrEqual(o.max!); }
      if (o.type === "choice") expect(Object.keys(o.choices!)).toContain(d);
      if (o.type === "toggle") expect(typeof d).toBe("boolean");
      if (o.type === "color") expect(d).toBeUndefined();
    }
    expect(new Set(OPTIONS.map((o) => o.key)).size).toBe(OPTIONS.length);
  });
  it("each look has its own, and what can't be is corrected", () => {
    const theme = { custom: { quiet: { corner: 99, gap: "x", ring: "#102030", show: "nope", folderMarks: false }, fan: { corner: 3 } } };
    expect(resolveCustom(theme as never, "quiet")).toMatchObject({ corner: 24, gap: 10, ring: "#102030", show: "item", folderMarks: false });
    expect(resolveCustom(theme as never, "fan")).toMatchObject({ corner: 3, gap: 3, ring: undefined, folderMarks: true });
  });
  it("keeps the highlight colour of older configurations", () => {
    expect(resolveCustom({ accent: "#ff0000" }, "detent").accent).toBe("#ff0000");
    expect(resolveCustom({ accent: "#ff0000", custom: { detent: { accent: "#00ff00" } } }, "detent").accent).toBe("#00ff00");
    expect(resolveCustom({ accent: "#ff0000" }, "fan").accent).toBeUndefined();
  });
});

describe("shapes of the newer looks", () => {
  it("a shadow goes around both ends, and is one circle when one end covers the other", () => {
    expect(hull(0, 0, 10, 50, 0, 12)).not.toContain("NaN");
    expect(hull(0, 0, 10, 1, 0, 30).match(/A/g)).toHaveLength(2);
    expect(wrapPoints([[0, 0], [10, 0], [10, 10], [0, 10], [5, 5]]).match(/[ML]/g)).toHaveLength(4); // what is inside doesn't count
    expect(thru([[0, 0], [10, 5], [20, 0]])).toMatch(/20\.00 0\.00$/);
  });
  it("neighbours in a level never have the same paint", () => {
    const menu = Array.from({ length: 12 }, (_, i) => url("n" + i));
    for (let i = 1; i < 12; i++) { expect(paintOf(menu, "n" + i)).not.toBe(paintOf(menu, "n" + (i - 1))); }
  });
});
