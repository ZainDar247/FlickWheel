import { describe, expect, it } from "vitest";
import starter from "../../config.starter.json?raw";
import { clash, duplicateTrigger, missing, takesOverTyping, unfinished } from "./checks";
import { parseConfig } from "./types";

describe("checks", () => {
  it("flags keys that people type with", () => {
    for (const s of ["K", "Shift+K", "5", "Space", "Enter", "Backquote", "Numpad1", "Left", "KeyA"]) expect(takesOverTyping(s), s).toBe(true);
    for (const s of ["Ctrl+K", "Alt+Space", "Super+Z", "F1", "Shift+F12", "Pause", "CapsLock", ""]) expect(takesOverTyping(s), s).toBe(false);
  });
  it("knows shortcuts that other programs need, however they are written", () => {
    expect(clash("control+c")).toContain("Copy");
    expect(clash("Super+KeyL")).toContain("will not open");
    expect(clash("Ctrl+Alt+Del")).toContain("will not open");
    expect(clash("Alt+Tab")).toContain("Switch windows");
    expect(clash("Ctrl+ArrowLeft")).toContain("Word left");
    for (const s of ["Ctrl+Shift+Z", "Ctrl+Alt+Space", "Ctrl+Shift+C", "F9", "", "Ctrl"]) expect(clash(s), s).toBeNull();
  });
  it("finds repeated triggers however they are written", () => {
    expect(duplicateTrigger([{ type: "keyboard", shortcut: "Ctrl+Shift+Z" }, { type: "keyboard", shortcut: "shift+control+z", mode: "hold" }])).not.toBeNull();
    expect(duplicateTrigger([{ type: "mouse", button: "middle" }, { type: "mouse", button: "middle" }])).not.toBeNull();
    expect(duplicateTrigger([{ type: "keyboard", shortcut: "Ctrl+Z" }, { type: "keyboard", shortcut: "Ctrl+Shift+Z" }, { type: "mouse", button: "back" }])).toBeNull();
  });
  it("finds items that can't do anything yet, at any depth", () => {
    const menu = [{ id: "f", children: [{ id: "a", action: { type: "open" as const, path: " " } }, { id: "b", action: { type: "settings" as const } }] }, { id: "c" }, { id: "d", action: { type: "url" as const, url: "https://" } }];
    expect(unfinished(menu).map((n) => n.id)).toEqual(["a", "c", "d"]);
    expect(missing({ id: "x", action: { type: "run", command: "calc.exe" } })).toBeNull();
  });
  it("ships a starter menu that is complete and needs no files of its own", () => {
    const r = parseConfig(starter);
    expect(r.ok && unfinished(r.config.menu)).toEqual([]);
    expect(starter).not.toContain(".rdp");
  });
});
