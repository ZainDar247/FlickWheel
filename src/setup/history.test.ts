import { expect, it } from "vitest";
import { begin, change, redone, undone } from "./history";

it("goes back and forth, and a new change ends what could be redone", () => {
  let h = change(change(begin("a"), "b"), "c");
  h = undone(undone(undone(h)));
  expect([h.now, h.past.length, h.next]).toEqual(["a", 0, ["b", "c"]]);
  h = redone(h);
  expect(h.now).toBe("b");
  h = change(h, "x");
  expect([redone(h).now, undone(h).now]).toEqual(["x", "b"]);
});
it("typing a name is one change, and putting something back is none", () => {
  let h = begin("");
  for (const [i, t] of ["W", "Wo", "Work"].entries()) h = change(h, t, "name:1", 1000 + i * 200);
  expect(undone(h).now).toBe("");
  expect(change(h, "Work", "", 5000)).toBe(h);
  expect(undone(change(h, "Works", "name:1", 9000)).now).toBe("Work"); // after a pause it is a new one
  expect(undone(change(h, "Play", "name:2", 1500)).now).toBe("Work");
});
