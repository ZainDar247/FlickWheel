import { describe, expect, it } from "vitest";
import type { InstalledApp } from "../lib/bridge";
import type { NodeT } from "../lib/types";
import { foldersOf, moveAll, putApp, putServers, putSite, shortName, siteOf, suggest, holdsAny, takeOut, takeOutServers, triggersFor, unpack, withoutEmpty, withPictures } from "./plan";

const app = (name: string): InstalledApp => ({ name, path: `shell:AppsFolder\\${name}` });
const flat = (l: NodeT[]): string => l.map((n) => n.label + (n.children ? `(${flat(n.children)})` : "")).join(",");
const ids = (l: NodeT[]): string[] => l.flatMap((n) => [n.id, ...ids(n.children ?? [])]);
const folder = (id: string, ...children: NodeT[]): NodeT => ({ id, label: id, children });

describe("what the setup suggests", () => {
  it("starts with the user's own browser and mail, then what many people use", () => {
    const all = ["7-Zip", "Calculator", "Google Chrome", "Microsoft Teams", "Outlook (new)", "Slack", "Zebra"].map(app), s = suggest(all, [app("Google Chrome").path, app("Outlook (new)").path, "gone"]);
    expect(s.apps.map((a) => a.name)).toEqual(["Google Chrome", "Outlook (new)", "Microsoft Teams", "Slack", "Calculator", "7-Zip", "Zebra"]);
    expect(s.ticked).toBe(4);
    expect(suggest([app("Zebra")], []).ticked).toBe(0);
    expect(suggest(["Teams", "Slack", "VS Code", "Word", "Excel", "Spotify", "WhatsApp"].map(app), []).ticked).toBe(6);
  });
  it("uses the names people say", () => expect(["Microsoft Teams", "Google Chrome", "Visual Studio Code", "Outlook (new)", "Microsoft", "SQL Server"].map(shortName)).toEqual(["Teams", "Chrome", "VS Code", "Outlook", "Microsoft", "SQL Server"]));
  it("understands addresses the way people type them", () => {
    expect(siteOf("github.com")).toEqual({ label: "GitHub", url: "https://github.com" });
    expect(siteOf(" www.bbc.co.uk/news ")).toEqual({ label: "Bbc", url: "https://www.bbc.co.uk/news" });
    expect(siteOf("http://10.0.0.5:89/portal?page=1")).toEqual({ label: "10.0.0.5", url: "http://10.0.0.5:89/portal?page=1" });
    expect(siteOf("calendar.google.com")?.label).toBe("Calendar");
    for (const bad of ["", "hello", "two words.com", "javascript:alert(1)", "file:///c:/x", "ftp://a.b"]) expect(siteOf(bad), bad).toBeNull();
  });
});

describe("putting things on the ring", () => {
  const start = [folder("Work"), folder("Home")];
  it("goes into the folder that is marked, and is moved instead of doubled", () => {
    let m = putApp(putApp(start, "Work", app("Microsoft Teams")), null, app("Slack"));
    expect(flat(m)).toBe("Work(Teams),Home(),Slack");
    m = putSite(putApp(m, "Home", app("Microsoft Teams")), "Home", siteOf("github.com")!);
    expect(flat(m)).toBe("Work(),Home(Teams,GitHub),Slack");
    expect(flat(putApp(m, null, app("Notepad"), "slack"))).toBe("Work(),Home(Teams,GitHub),Notepad,Slack");
    expect(flat(putSite(m, null, siteOf("https://github.com/")!))).toBe("Work(),Home(Teams),Slack,GitHub");
  });
  it("taking something out leaves no folder that became empty by it, but keeps one that waits to be filled", () => {
    const m = putApp(start, "Work", app("A"));
    expect(flat(takeOut(m, [{ type: "open", path: app("A").path }]))).toBe("Home()");
    expect(flat(withoutEmpty(m))).toBe("Work(A)");
  });
  it("adds the icons only for the apps", () => expect(withPictures([...putApp([], null, app("A")), { id: "x", label: "X", action: { type: "url", url: "u" } }], { [app("A").path]: "images/a.png" })).toMatchObject([{ image: "images/a.png", display: "image+text" }, { id: "x" }]));
});

describe("remote desktops from several places", () => {
  const f = (path: string, group: string | null = null) => ({ name: path.split("\\").pop()!.replace(".rdp", ""), group, path });
  const work = { dir: "C:\\RDP", files: [f("C:\\RDP\\North\\A.rdp", "North"), f("C:\\RDP\\South\\A.rdp", "South"), f("C:\\RDP\\C.rdp")] }, home = { dir: "D:\\$Home\\", files: [f("D:\\$Home\\D.rdp")] };
  it("every folder that was picked becomes a folder, like on the PC", () => {
    const m = putServers([folder("IT")], null, [work, home, { dir: "E:\\", files: [] }]);
    expect(flat(m)).toBe("IT(),RDP(North(A),South(A),C),$Home(D)");
    expect(new Set(ids(m)).size).toBe(ids(m).length);
    expect(m[2].children![0].action).toEqual({ type: "rdp", file: "D:\\$$Home\\D.rdp" }); // not the start of a variable
    expect(flat(putServers([folder("IT")], "IT", [home]))).toBe("IT($Home(D))");
  });
  it("picking the same folder again changes nothing, and it can be taken out", () => {
    const m = putServers([folder("IT")], null, [work, home]);
    expect(putServers(m, null, [work])).toEqual(m);
    expect(flat(takeOutServers(m, work))).toBe("IT(),$Home(D)");
    expect([holdsAny(m, work), holdsAny(takeOutServers(m, work), work)]).toEqual([true, false]);
  });
});

describe("arranging", () => {
  const leaf = (id: string): NodeT => ({ id, label: id }), m = [leaf("a"), leaf("b"), folder("s", leaf("s1"), leaf("s2")), folder("w")];
  it("moves several at once, never a folder into itself", () => {
    expect(flat(moveAll(m, ["a", "s1"], "w"))).toBe("b,s(s2),w(a,s1)");
    expect(flat(moveAll(m, ["s", "s1"], "w"))).toBe("a,b,w(s(s1,s2))");
    expect(moveAll(m, ["w"], "w")).toEqual(m);
    const nested = moveAll(m, ["s"], "w");
    expect(moveAll(nested, ["w"], "s")).toEqual(nested);
    expect(flat(moveAll(nested, ["s2", "b"], null, "a"))).toBe("s2,b,a,w(s(s1))");
  });
  it("unpacks a folder where it was", () => expect(flat(unpack([m[0], m[2], m[1]], "s"))).toBe("a,s1,s2,b"));
  it("names the folders around a folder", () => expect(foldersOf(moveAll(m, ["s"], "w")).map((x) => [...x.up, x.node.label].join("/"))).toEqual(["w", "w/s"]));
});

it("any number of ways to open the ring work side by side", () => {
  const w = { keyboard: true, shortcut: "Ctrl+Shift+Z", wheel: true, side: true, sideButton: "forward" as const };
  expect(triggersFor(w).map((t) => (t.type === "mouse" ? t.button : t.shortcut))).toEqual(["Ctrl+Shift+Z", "middle", "forward"]);
  expect(triggersFor({ ...w, keyboard: false, side: false })).toEqual([{ type: "mouse", button: "middle", mode: "press" }]);
});
