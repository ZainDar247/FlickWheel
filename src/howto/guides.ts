import { fill } from "../lib/brand";
import list from "./guides.json";
import timings from "./timings.json";
import type { Tab } from "../settings/Shell";

/** One how-to guide. The texts are in guides.json, which the command line and docs/HOWTO.md use as well. */
export interface Guide {
  id: string;
  title: string;
  summary: string;
  /** The page of Settings it is about. */
  tab: Tab;
  /** Other pages whose ? lists it too. */
  also?: Tab[];
  /** Extra words to find it by. */
  words: string;
  steps: string[];
  /** The same on the command line. */
  commands: string[];
  /** A heading in the complete guide that says more. */
  more?: string;
}
export const GUIDES = JSON.parse(fill(JSON.stringify(list))) as Guide[];
/** The guides behind the ? of a page: first the ones about it, then the ones that are also useful there. */
export const guidesFor = (tab: Tab) => [...GUIDES.filter((g) => g.tab === tab), ...GUIDES.filter((g) => g.also?.includes(tab))];
export const guideById = (id: string | null | undefined) => GUIDES.find((g) => g.id === id);

/** When each step starts in the video, in seconds; written by scripts/howto/record.mjs. */
export const timing = (id: string): { seconds: number; at: number[] } | undefined => (timings as Record<string, { seconds: number; at: number[] }>)[id];

/** Every word has to occur somewhere in the guide; titles count most. */
export function findGuides(query: string): Guide[] {
  const filler = ["how", "to", "do", "i", "can", "a", "an", "the", "my", "in"]; // "how do I add a website"
  const words = query.toLowerCase().split(/[\s?]+/).filter((w) => w && !filler.includes(w));
  if (!words.length) return GUIDES;
  const score = (g: Guide) => {
    const title = g.title.toLowerCase(), rest = [g.summary, g.words, ...g.steps].join(" ").toLowerCase();
    let s = 0;
    for (const w of words) { if (title.includes(w)) s += 3; else if (g.words.includes(w)) s += 2; else if (rest.includes(w)) s += 1; else return 0; }
    return s;
  };
  return GUIDES.map((g) => [score(g), g] as const).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, g]) => g);
}

/** Which step is being shown at this moment of the video. */
export function stepAt(at: number[], seconds: number): number {
  let i = 0;
  while (i + 1 < at.length && at[i + 1] <= seconds + 0.05) i++;
  return i;
}
