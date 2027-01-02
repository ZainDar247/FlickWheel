import { expect, test } from "vitest";
import { menuFor, plainName, wayFor } from "./programs";
import type { NodeT } from "./types";

const item = (id: string): NodeT => ({ id, label: id });
const menu: NodeT[] = [item("mail"), { id: "x", programs: ["EXCEL.EXE"], onlyThere: true, children: [item("sum")] }, { id: "w", children: [{ id: "c", programs: ["chrome"], children: [item("tab")] }, item("other")] }, { id: "e", programs: ["word.exe"], children: [] }];
const ids = (ns: NodeT[]) => ns.map((n) => n.id);

test("the same program, however it is written", () => { expect(plainName("C:\\Apps\\EXCEL.EXE")).toBe("excel"); expect(plainName(" Excel ")).toBe("excel"); });

test("the way to a program's folder", () => {
  expect(ids(wayFor(menu, "excel.exe"))).toEqual(["x"]);
  expect(ids(wayFor(menu, "chrome.exe"))).toEqual(["w", "c"]);
  for (const app of ["notepad.exe", "word.exe", null, undefined, ""]) expect(wayFor(menu, app)).toEqual([]); // an empty folder is no ring
});

test("a folder can be there only for its program", () => {
  expect(ids(menuFor(menu, "notepad.exe"))).toEqual(["mail", "w", "e"]);
  expect(ids(menuFor(menu, "Excel.exe"))).toEqual(["mail", "x", "w", "e"]);
  expect(ids(menuFor([menu[1]], "notepad.exe"))).toEqual(["x"]); // rather that than nothing
  expect(ids(menuFor([{ id: "a", onlyThere: true, children: [item("b")] }, item("c")], null))).toEqual(["a", "c"]); // no program chosen yet
});
