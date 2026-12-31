// Writes assets/icon-names.txt: the icon names the ring can draw, so the CLI can search and validate them.
import { writeFileSync } from "node:fs";
import { icons } from "lucide-react";

const names = Object.keys(icons).sort();
writeFileSync(new URL("../assets/icon-names.txt", import.meta.url), names.join("\n") + "\n");
console.log(`${names.length} icon names written`);
