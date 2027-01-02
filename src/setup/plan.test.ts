import { describe, expect, it } from "vitest";
import type { InstalledApp } from "../lib/bridge";
import type { NodeT } from "../lib/types";
import { buildMenu, PLACES, shortName, siteOf, suggest, triggersFor, type Choices } from "./plan";

const app = (name: string): InstalledApp => ({ name, path: `shell:AppsFolder\\${name}` }), none: Choices = { apps: [], places: [], sites: [], servers: [] };
const flat = (l: NodeT[]): string => l.map((n) => n.label + (n.children ? `(${flat(n.children)})` : "")).join(",");
const ids = (l: NodeT[]): string[] => l.flatMap((n) => [n.id, ...ids(n.children ?? [])]);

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

describe("the menu that comes out", () => {
  const apps = (n: number) => Array.from({ length: n }, (_, i) => app("App " + (i + 1)));
  it("never has more than eight items on the first ring", () => {
    expect(buildMenu({ ...none, apps: apps(8) })).toHaveLength(8);
    const m = buildMenu({ apps: apps(12), places: PLACES, sites: ["a.com", "b.com", "c.com"].map((x) => siteOf(x)!), servers: [{ name: "S", path: "C:\\s.rdp", group: null }] });
    expect(flat(m)).toBe("App 1,App 2,App 3,App 4,More apps(App 5,App 6,App 7,App 8,App 9,App 10,App 11,App 12),Folders(Documents,Downloads,Desktop,Pictures),Websites(A,B,C),S");
    expect(new Set(ids(m)).size).toBe(ids(m).length);
  });
  it("keeps the folders the servers were in, if there is more than one", () => {
    const s = (name: string, group: string | null) => ({ name, group, path: `C:\\$x\\${name}.rdp` });
    expect(flat(buildMenu({ ...none, servers: [s("A", "P"), s("B", "P")] }))).toBe("Servers(A,B)");
    const m = buildMenu({ ...none, servers: [s("C", null), s("A", "P"), s("A", "T")] });
    expect(flat(m)).toBe("Servers(C,P(A),T(A))");
    expect(new Set(ids(m)).size).toBe(6);
    expect(m[0].children![0].action).toEqual({ type: "rdp", file: "C:\\$$x\\C.rdp" }); // not the start of a variable
  });
  it("is empty when nothing was chosen", () => expect(buildMenu(none)).toEqual([]));
});

it("any number of ways to open the ring work side by side", () => {
  const w = { keyboard: true, shortcut: "Ctrl+Shift+Z", wheel: true, side: true, sideButton: "forward" as const };
  expect(triggersFor(w).map((t) => (t.type === "mouse" ? t.button : t.shortcut))).toEqual(["Ctrl+Shift+Z", "middle", "forward"]);
  expect(triggersFor({ ...w, keyboard: false, side: false })).toEqual([{ type: "mouse", button: "middle", mode: "press" }]);
});
