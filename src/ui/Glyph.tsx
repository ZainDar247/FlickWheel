import { icons, type LucideIcon } from "lucide-react";
import { isEmoji } from "../lib/checks";

export const iconByName = (name?: string): LucideIcon | undefined =>
  name ? (icons as unknown as Record<string, LucideIcon>)[name] : undefined;

export { isEmoji };
