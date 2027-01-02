/** The looks whose Settings window is a room of its own instead of a frame around the shared pages. */
import type { LookId } from "../../lib/looks";
import { AstrolabeRoom } from "./astrolabe";
import { DeparturesRoom } from "./departures";
import type { RoomProps } from "./kit";
import { DraftRoom } from "./draft";
import { MobileRoom } from "./mobile";
import { PatchRoom } from "./patch";
import { PebbleRoom } from "./pebble";
import { PondRoom } from "./pond";
import { QuestRoom } from "./quest";
import { RiotRoom } from "./riot";
import { RoseRoom } from "./rose";
import { StitchRoom } from "./stitch";
import { UmbraRoom } from "./umbra";
import "./rooms.css";

export const ROOMS: Partial<Record<LookId, (r: RoomProps) => React.ReactNode>> = {
  pebble: PebbleRoom, rose: RoseRoom, departures: DeparturesRoom, quest: QuestRoom, riot: RiotRoom, astrolabe: AstrolabeRoom,
  umbra: UmbraRoom, patch: PatchRoom, pond: PondRoom, draft: DraftRoom, mobile: MobileRoom, stitch: StitchRoom,
};
