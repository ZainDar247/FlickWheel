import { expect, it } from "vitest";
import ai from "../../docs/AI.md?raw";
import guide from "../../docs/GUIDE.md?raw";
import readme from "../../README.md?raw";
// @ts-expect-error a plain script without types
import { pages } from "../../scripts/brand.mjs";
import { nameParts } from "./brand";

it("README.md and docs are made from the brand and docs/src (npm run brand)", () => {
  const made = pages() as Record<string, string>;
  for (const [file, text] of [["README.md", readme], ["docs/GUIDE.md", guide], ["docs/AI.md", ai]]) {
    expect(text.replace(/\r/g, ""), file).toBe(made[file]);
    expect(text, file).not.toContain("{{");
  }
});
it("splits a name for the looks that colour its last part", () => {
  expect(nameParts("TwoParts")).toEqual(["Two", "Parts"]);
  expect(nameParts("productivity.larp")).toEqual(["productivity", ".larp"]);
  expect(nameParts("Hoop")).toEqual(["Hoop", ""]);
});
