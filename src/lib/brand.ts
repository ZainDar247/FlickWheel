import { command, name } from "../../brand/brand.json"; // only these two: the former names are nothing for the window

/** The name people see and the command they type: both are set in brand/brand.json. */
export const NAME: string = name;
export const COMMAND: string = command;
export const fill = (text: string) => text.replaceAll("{{name}}", NAME).replaceAll("{{command}}", COMMAND);
/** "TwoParts" gives ["Two", "Parts"]: some looks colour the last part. */
export const nameParts = (of = NAME): [string, string] => { const m = /^(.+?)((?:[.\s-]|(?<=[a-z])(?=[A-Z]))[^.\s-]+)$/.exec(of); return m ? [m[1], m[2]] : [of, ""]; };
