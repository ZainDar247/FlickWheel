/** The looks of the ring. How each one is drawn is in src/looks/, what can be changed about it in src/looks/options.json. */
export type LookId = "quiet" | "detent" | "headline" | "fan" | "ferro" | "pebble" | "rose" | "departures" | "quest" | "riot" | "astrolabe"
  | "umbra" | "patch" | "pond" | "draft" | "mobile" | "stitch";

export interface LookInfo {
  id: LookId;
  label: string;
  hint: string;
  /** Light or dark when the user hasn't said. */
  mode: "dark" | "light";
  /** Its own highlight colour; null for looks that bring a colour for every item. Same values as in looks.css. */
  accent: { dark: string; light: string } | null;
}

export const LOOKS: LookInfo[] = [
  { id: "quiet", label: "Quiet", hint: "Calm, like part of Windows 11", mode: "dark", accent: { dark: "#60cdff", light: "#005fb8" } },
  { id: "detent", label: "Detent", hint: "A dial that clicks into place", mode: "light", accent: { dark: "#ff6a26", light: "#c8440b" } },
  { id: "headline", label: "Headline", hint: "One big word in the middle", mode: "dark", accent: null },
  { id: "fan", label: "Fan", hint: "Cards; folders open around the ring", mode: "light", accent: null },
  { id: "ferro", label: "Ferro", hint: "A liquid that follows the pointer", mode: "dark", accent: { dark: "#ff5a4d", light: "#d42b1e" } },
  { id: "pebble", label: "Pebble", hint: "No bigger than a coin; names grow out of it", mode: "dark", accent: { dark: "#ffd057", light: "#ffc93d" } },
  { id: "rose", label: "Rose", hint: "Stained glass that lights up", mode: "dark", accent: null },
  { id: "departures", label: "Departures", hint: "A station board with clattering letters", mode: "dark", accent: { dark: "#ffcc1a", light: "#ffcc1a" } },
  { id: "quest", label: "Quest", hint: "The menu of a 16-bit game", mode: "dark", accent: { dark: "#ffd94a", light: "#ffd94a" } },
  { id: "riot", label: "Riot", hint: "A torn punk magazine", mode: "dark", accent: { dark: "#ffe500", light: "#ffe500" } },
  { id: "astrolabe", label: "Astrolabe", hint: "A brass instrument that looks into folders", mode: "dark", accent: { dark: "#ffdf8a", light: "#1b4fb8" } },
  { id: "umbra", label: "Umbra", hint: "Your pointer is the light", mode: "light", accent: { dark: "#d98324", light: "#ffd777" } },
  { id: "patch", label: "Patch", hint: "A synthesizer panel with a springy cable", mode: "dark", accent: null },
  { id: "pond", label: "Pond", hint: "Lily pads, and a koi that swims to your choice", mode: "light", accent: { dark: "#d97b9c", light: "#f6a9bd" } },
  { id: "draft", label: "Draft", hint: "A blueprint that measures your pointer", mode: "dark", accent: { dark: "#ffd54a", light: "#c22f1e" } },
  { id: "mobile", label: "Mobile", hint: "A hanging sculpture that keeps its balance", mode: "light", accent: { dark: "#f7c531", light: "#d8331f" } },
  { id: "stitch", label: "Stitch", hint: "Felt patches, sewn while you wait", mode: "light", accent: { dark: "#ffcf66", light: "#b02e22" } },
];

export const getLook = (id: unknown): LookInfo => LOOKS.find((l) => l.id === (typeof id === "string" ? id.toLowerCase() : "")) ?? LOOKS[0];
