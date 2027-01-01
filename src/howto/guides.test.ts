import { describe, expect, it } from "vitest";
import guide from "../../docs/GUIDE.md?raw";
import page from "../../docs/HOWTO.md?raw";
// @ts-expect-error a plain script without types
import { howtoPage } from "../../scripts/howto/docs.mjs";
import { fill } from "../lib/brand";
import { TABS } from "../settings/Shell";
import { findGuides, guideById, GUIDES, guidesFor, stepAt, timing } from "./guides";

const files = Object.keys(import.meta.glob("../../public/howto/*", { query: "?url" })).map((f) => f.split("/").pop());

describe("how-to guides", () => {
  it("has a video, a picture and the start of every step for each guide", () => {
    for (const g of GUIDES) {
      const t = timing(g.id);
      expect(files, g.id).toEqual(expect.arrayContaining([`${g.id}.webm`, `${g.id}.jpg`]));
      expect(t?.at, `${g.id}: run npm run howto -- ${g.id}`).toHaveLength(g.steps.length);
      expect(t!.at).toEqual([...t!.at].sort((a, b) => a - b));
      expect(t!.at[0]).toBe(0);
      expect(t!.seconds).toBeGreaterThan(t!.at.at(-1)!);
    }
    expect(files).toHaveLength(GUIDES.length * 2); // nothing left over from a guide that is gone
  });
  it("every page of Settings has guides, and every guide a page", () => {
    for (const t of TABS) expect(guidesFor(t.id).length, t.label).toBeGreaterThan(1);
    for (const g of GUIDES) expect(TABS.map((t) => t.id)).toContain(g.tab);
    expect(new Set(GUIDES.map((g) => g.id)).size).toBe(GUIDES.length);
  });
  it("is found by what people type", () => {
    const first = (q: string) => findGuides(q)[0]?.id;
    expect(first("website")).toBe("add-website");
    expect(first("how do I add a website?")).toBe("add-website");
    expect(first("same password")).toBe("rdp-accounts");
    expect(first("HOTKEY")).toBe("shortcut");
    expect(first("dark")).toBe("looks");
    expect(findGuides("")).toHaveLength(GUIDES.length);
    expect(findGuides("zebra")).toEqual([]);
  });
  it("knows which step is being shown", () => {
    expect([0, 2.9, 3, 9].map((t) => stepAt([0, 3, 6], t))).toEqual([0, 0, 1, 2]);
  });
  it("docs/HOWTO.md is up to date (npm run brand), and links to headings that exist", () => {
    expect(page.replace(/\r/g, "")).toBe(fill(howtoPage(GUIDES)));
    for (const g of GUIDES) if (g.more) expect(guide.toLowerCase()).toContain(`\n### ${g.more.replace(/-/g, " ")}`);
    expect(guideById("rdp-accounts")?.more).toBeTruthy();
  });
});
