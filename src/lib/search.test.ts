import { describe, expect, it } from "vitest";
import { findApps, withApp } from "./apps";
import { searchMenu, tellApart } from "./search";
import type { NodeT } from "./types";

const menu: NodeT[] = [
  { id: "srv", label: "Servers", children: [{ id: "de", label: "Büro", children: [{ id: "d1", label: "Dev 1" }, { id: "d2", label: "Old dev" }] }] },
  { id: "x", label: "Video devices" }, { id: "nameless" },
];
const ids = (q: string, most?: number) => searchMenu(menu, q, most).map((f) => f.node.id);

describe("searching the menu", () => {
  it("looks in every folder, best matches first", () => {
    expect(ids("dev")).toEqual(["d1", "d2", "x"]);
    expect(ids("dev", 1)).toEqual(["d1"]);
    expect(searchMenu(menu, "dev 1")[0].where).toEqual(["Servers", "Büro"]);
  });
  it("finds folders, parts of words and names without an accent", () => {
    expect(ids("erv")).toEqual(["srv"]);
    expect(ids("BURO")).toEqual(["de"]);
    expect(ids("name")).toEqual(["nameless"]);
    expect(ids("  ")).toEqual([]);
    expect(ids("(")).toEqual([]);
  });
});

describe("what is written next to results", () => {
  const it2 = (label: string, file = "x"): NodeT => ({ id: label + file, label, action: { type: "rdp", file } }), dir = (label: string, ...children: NodeT[]): NodeT => ({ id: label + children[0]?.id, label, children });
  const tags = (menu: NodeT[], q: string) => tellApart(searchMenu(menu, q));
  it("is the folder, if they come from different ones", () => {
    expect(tags([dir("Others", it2("Dev 1"), it2("Dev 2")), dir("Admin", it2("Dev (admin)")), it2("Devices")], "dev")).toEqual(["Others", "Others", "Admin", null]);
    expect(tags([dir("Others", it2("Dev 1"), it2("Dev 2"))], "dev")).toEqual([null, null]); // all in one place: nothing to tell
  });
  it("is never the same for the same name", () => {
    expect(tags([dir("North", it2("Dev 1")), dir("South", it2("dev 1", "y"), it2("Dev 2")), it2("Dév 1", "z")], "dev")).toEqual(["North", "South", "South", "On the ring"]);
  });
  it("has as many folders as it takes", () => {
    expect(tags([dir("A", dir("Test", it2("Web"))), dir("B", dir("Test", it2("Web", "y")))], "web")).toEqual(["A › Test", "B › Test"]);
    expect(tags([dir("A", dir("Test", it2("Web"))), dir("Live", it2("Web", "y"))], "web")).toEqual(["Test", "Live"]);
  });
  it("is what they open if the folder is the same", () => {
    expect(tags([dir("A", it2("Web", "C:\\one\\w.rdp"), it2("Web", "C:\\two\\w.rdp"))], "web")).toEqual(["one", "two"]);
    expect(tags([{ id: "1", label: "Mail", action: { type: "url", url: "https://www.a.com/" } }, { id: "2", label: "Mail", action: { type: "url", url: "https://b.com/x" } }], "mail")).toEqual(["a.com", "b.com/x"]);
  });
});

describe("choosing an installed app", () => {
  const app = { name: "Slack", path: "shell:AppsFolder\\X!Slack" };
  it("fills in the name only if there is none yet", () => {
    expect(withApp({ id: "a", label: "New item" }, app, "images/app-Slack.png")).toEqual({ action: { type: "open", path: app.path }, label: "Slack", image: "images/app-Slack.png", display: "image+text" });
    expect(withApp({ id: "a", label: "Chat", display: "icon" }, app, null)).toEqual({ action: { type: "open", path: app.path } });
  });
  it("is found by any word of its name", () => {
    const list = ["Visual Studio Code", "Codec Tool", "Xcode"].map((name) => ({ name, path: name }));
    expect(findApps(list, "code").map((a) => a.name)).toEqual(["Codec Tool", "Visual Studio Code", "Xcode"]);
    expect(findApps(list, "")).toHaveLength(3);
  });
});
