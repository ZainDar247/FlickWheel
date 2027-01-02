import { describe, expect, it } from "vitest";
import { findApps, withApp } from "./apps";
import { searchMenu } from "./search";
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
