/** The looks of the ring. How each one is drawn is in src/looks/; "classic" is src/ui/Ring.tsx with its colour themes. */
export type LookId = "quiet" | "detent" | "headline" | "fan" | "ferro" | "classic";

export interface LookInfo {
  id: LookId;
  label: string;
  hint: string;
  /** Light or dark when the user hasn't said. Classic follows its colour theme instead. */
  mode: "dark" | "light";
  /** Its highlight colour, which the user can replace; null for looks that bring a colour for every item. Same values as in looks.css. */
  accent: { dark: string; light: string } | null;
}

export const LOOKS: LookInfo[] = [
  { id: "quiet", label: "Quiet", hint: "Calm, like part of Windows 11", mode: "dark", accent: { dark: "#60cdff", light: "#005fb8" } },
  { id: "detent", label: "Detent", hint: "A dial that clicks into place", mode: "light", accent: { dark: "#ff6a26", light: "#c8440b" } },
  { id: "headline", label: "Headline", hint: "One big word in the middle", mode: "dark", accent: null },
  { id: "fan", label: "Fan", hint: "Cards; folders open around the ring", mode: "light", accent: null },
  { id: "ferro", label: "Ferro", hint: "A liquid that follows the pointer", mode: "dark", accent: { dark: "#ff5a4d", light: "#d42b1e" } },
  { id: "classic", label: "Classic", hint: "The original ring, with colour themes", mode: "dark", accent: { dark: "#4f8cff", light: "#4f8cff" } },
];

export const getLook = (id: unknown): LookInfo => LOOKS.find((l) => l.id === (typeof id === "string" ? id.toLowerCase() : "")) ?? LOOKS[0];
