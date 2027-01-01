import brand from "../../brand/brand.json";

/** The name people see and the command they type: both are set in brand/brand.json. */
export const NAME: string = brand.name;
export const COMMAND: string = brand.command;
export const fill = (text: string) => text.replaceAll("{{name}}", NAME).replaceAll("{{command}}", COMMAND);
/** "TwoParts" gives ["Two", "Parts"]: some looks colour the last part. */
export const nameParts = (name = NAME): [string, string] => { const m = /^(.+?)((?:[.\s-]|(?<=[a-z])(?=[A-Z]))[^.\s-]+)$/.exec(name); return m ? [m[1], m[2]] : [name, ""]; };
