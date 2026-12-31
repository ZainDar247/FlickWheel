import { icons } from "lucide-react";
import { expect, it } from "vitest";
import listedText from "../../assets/icon-names.txt?raw";

// the CLI validates icons against this file: after updating lucide-react run `npm run icons`
it("assets/icon-names.txt lists exactly the icons the ring can draw", () => {
  const listed = listedText.split(/\r?\n/).filter(Boolean);
  expect(listed).toEqual(Object.keys(icons).sort());
});
