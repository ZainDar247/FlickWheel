import { ACTION_TYPES, DISPLAY_MODES, type ActionT, type ActionType, type NodeT, type Shell } from "../lib/types";
import { ClipboardPaste, FolderOpen, Globe, Keyboard, Layers, Monitor, OctagonX, Settings, SquareTerminal, type LucideIcon } from "lucide-react";
import { missing } from "../lib/checks";
import { AppButton } from "./AppPicker";
import { StepsEditor } from "./Steps";
import { KeysInput, PasteEditor } from "./Typing";
import { ProgramsEditor } from "./Programs";
import { HowTo } from "../howto/HowTo";
import { ColorInput, Field, IconPicker, ImageInput, PathInput } from "./widgets";

const DISPLAY_LABEL: Record<string, string> = {
  text: "Text only", icon: "Icon only", image: "Image only", "icon+text": "Icon + text", "image+text": "Image + text",
};

export function defaultAction(type: ActionType): ActionT {
  switch (type) {
    case "open": return { type, path: "" };
    case "rdp": return { type, file: "" };
    case "run": return { type, command: "" };
    case "url": return { type, url: "https://" };
    case "keys": return { type, keys: "" };
    case "paste": return { type };
    case "several": return { type, steps: [] };
    case "settings": case "close-stuck": return { type };
  }
}

const FITTING: Partial<Record<ActionType, string>> = { several: "Layers", keys: "Keyboard", paste: "ClipboardPaste", "close-stuck": "OctagonX" };
/** The item as another kind, with a fitting icon if it has none. */
export const ofKind = (n: NodeT, type: ActionType): Partial<NodeT> => ({ action: defaultAction(type), ...(FITTING[type] && !n.icon && !n.image ? { icon: FITTING[type] } : {}) });

const KIND_ICON: Record<ActionType, LucideIcon> = { open: FolderOpen, url: Globe, rdp: Monitor, run: SquareTerminal, keys: Keyboard, paste: ClipboardPaste, several: Layers, settings: Settings, "close-stuck": OctagonX };
const HELP: Record<ActionType, string | undefined> = { open: "add-app", url: "add-website", rdp: "remote-desktop", run: "run-command", keys: undefined, paste: undefined, several: undefined, settings: undefined, "close-stuck": undefined };

function ActionEditor({ node, menu, patch, action, onChange }: { menu: NodeT[]; node: NodeT; patch: (p: Partial<NodeT>) => void; action: ActionT; onChange: (a: ActionT) => void }) {
  const set = (p: Partial<ActionT>) => onChange({ ...action, ...p } as ActionT);
  const meta = ACTION_TYPES.find((a) => a.type === action.type);
  return (
    <>
      <Field group label="Action" hint={meta?.hint} help={HELP[action.type]}>
        <span className="kinds" role="radiogroup" aria-label="Action">
          {ACTION_TYPES.map((a) => { const Icon = KIND_ICON[a.type], on = a.type === action.type; return <button type="button" key={a.type} role="radio" aria-checked={on} className={"kind" + (on ? " on" : "")} onClick={() => { if (!on) patch(ofKind(node, a.type)); }}><Icon size={18} strokeWidth={1.7} />{a.label}</button>; })}
        </span>
      </Field>
      {action.type === "keys" && <Field group label="Shortcut" hint="Record takes what you press. Several after each other have a space between them, such as Ctrl+K Ctrl+S."><KeysInput value={action.keys} onChange={(keys) => onChange({ type: "keys", keys })} /></Field>}
      {action.type === "paste" && <Field group label="Text and pictures"><PasteEditor value={action} onChange={(v) => onChange({ type: "paste", ...v })} /></Field>}
      {action.type === "several" && <Field group label="Opens, in this order"><StepsEditor steps={action.steps} menu={menu} self={node.id} onChange={(steps) => onChange({ type: "several", steps })} /></Field>}
      {action.type === "rdp" && (
        <>
          <Field label="RDP file" help="rdp-accounts" hint="Use ${NAME} to insert a value from your .env, e.g. ${RDP_DIR}\admin\server1.rdp">
            <PathInput value={action.file} onChange={(file) => set({ file })} extensions={["rdp"]} title="Choose an .rdp file" />
          </Field>
          <Field label="Extra mstsc arguments" hint="One per line, e.g. /admin or /multimon">
            <textarea rows={2} value={(action.args ?? []).join("\n")} spellCheck={false}
              onChange={(e) => set({ args: e.target.value ? e.target.value.split("\n") : undefined })} />
          </Field>
        </>
      )}
      {action.type === "open" && (
        <Field group label="Path" hint="Apps lists what is installed; an app chosen there keeps working after it is updated. Browse picks any file. ${NAME} reads from .env">
          <PathInput value={action.path} title="Choose a file" onChange={(path) => set({ path })}><AppButton node={node} patch={patch} /></PathInput>
        </Field>
      )}
      {action.type === "url" && (
        <Field label="URL"><input value={action.url} onChange={(e) => set({ url: e.target.value })} spellCheck={false} /></Field>
      )}
      {action.type === "run" && action.terminal && (
        <>
          <Field group label="Run as">
            <span className="seg">
              <button type="button" className="seg-btn" onClick={() => set({ terminal: undefined, shell: undefined, keepOpen: undefined })}>Program</button>
              <button type="button" className="seg-btn on">Terminal command</button>
            </span>
          </Field>
          <Field label="Command" hint="Typed exactly as you would in the terminal, e.g. npm run dev. ${NAME} reads from .env">
            <textarea rows={3} value={action.command} spellCheck={false} onChange={(e) => set({ command: e.target.value })} />
          </Field>
          <Field label="Terminal" hint="PowerShell 7 (pwsh) must be installed to use it.">
            <select value={action.shell ?? "powershell"} onChange={(e) => set({ shell: e.target.value === "powershell" ? undefined : (e.target.value as Shell) })}>
              <option value="powershell">Windows PowerShell</option>
              <option value="pwsh">PowerShell 7 (pwsh)</option>
              <option value="cmd">Command Prompt (cmd)</option>
            </select>
          </Field>
          <Field label="Working directory"><input value={action.cwd ?? ""} onChange={(e) => set({ cwd: e.target.value || undefined })} spellCheck={false} /></Field>
          <label className="check"><input type="checkbox" checked={action.keepOpen !== false} onChange={(e) => set({ keepOpen: e.target.checked ? undefined : false })} /> Keep the window open when the command finishes</label>
        </>
      )}
      {action.type === "run" && !action.terminal && (
        <>
          <Field group label="Run as">
            <span className="seg">
              <button type="button" className="seg-btn on">Program</button>
              <button type="button" className="seg-btn" onClick={() => set({ terminal: true, args: undefined, hidden: undefined })}>Terminal command</button>
            </span>
          </Field>
          <Field label="Program"><PathInput value={action.command} onChange={(command) => set({ command })} extensions={["exe", "bat", "cmd", "lnk"]} /></Field>
          <Field label="Arguments" hint="One per line">
            <textarea rows={3} value={(action.args ?? []).join("\n")} spellCheck={false}
              onChange={(e) => set({ args: e.target.value ? e.target.value.split("\n") : undefined })} />
          </Field>
          <Field label="Working directory"><input value={action.cwd ?? ""} onChange={(e) => set({ cwd: e.target.value || undefined })} spellCheck={false} /></Field>
          <label className="check"><input type="checkbox" checked={!!action.hidden} onChange={(e) => set({ hidden: e.target.checked || undefined })} /> Hide the console window</label>
        </>
      )}
    </>
  );
}

/** Ask before something throws away what is inside a folder. */
export function okToEmpty(n: NodeT, what: string): boolean {
  const count = (ns: NodeT[]): number => ns.reduce((s, x) => s + 1 + count(x.children ?? []), 0);
  const c = count(n.children ?? []);
  return c === 0 || confirm(`“${n.label ?? n.id}” contains ${c} item${c === 1 ? "" : "s"}. ${what} deletes ${c === 1 ? "it" : "them"} too. Continue?`);
}

export function NodeForm({ node, menu, onChange }: { menu: NodeT[]; node: NodeT; onChange: (n: NodeT) => void }) {
  const isFolder = Array.isArray(node.children);
  const set = (p: Partial<NodeT>) => onChange({ ...node, ...p });
  const display = node.display ?? (node.image ? "image+text" : node.icon ? "icon+text" : "text");

  const todo = missing(node);
  return (
    <div className="form">
      {todo && <p className="field-hint warn">Not finished yet: {todo}.</p>}
      <Field label="Name"><input value={node.label ?? ""} onChange={(e) => set({ label: e.target.value || undefined })} /></Field>

      <Field group label="What does this slice do?">
        <span className="seg">
          <button type="button" className={"seg-btn" + (!isFolder ? " on" : "")}
            onClick={() => isFolder && okToEmpty(node, "Turning it into an action") && onChange({ ...node, children: undefined, programs: undefined, onlyThere: undefined, action: defaultAction("open") })}>Run an action</button>
          <button type="button" className={"seg-btn" + (isFolder ? " on" : "")}
            onClick={() => !isFolder && onChange({ ...node, action: undefined, children: [] })}>Open a sub-menu</button>
        </span>
      </Field>

      {!isFolder && <ActionEditor node={node} menu={menu} patch={set} action={node.action ?? defaultAction("open")} onChange={(action) => set({ action })} />}
      {isFolder && <p className="muted">Add items to this sub-menu with <b>+ Item</b> while it is selected. To go back, people click the centre of the ring.</p>}
      {isFolder && <Field group label="A ring for a program" hint="While you work in one of these, the ring opens with what is in this folder. Its centre leads to your normal ring."><ProgramsEditor node={node} set={set} /></Field>}

      <div className="head"><h4>Appearance</h4><HowTo id="icons" /></div>
      <Field group label="Icon"><IconPicker value={node.icon} onChange={(icon) => set({ icon })} /></Field>
      <Field label="Show">
        <select value={display} onChange={(e) => set({ display: e.target.value as NodeT["display"] })}>
          {DISPLAY_MODES.map((m) => <option key={m} value={m}>{DISPLAY_LABEL[m]}</option>)}
        </select>
      </Field>
      <details className="extra" open={!!node.image || !!node.color || undefined}><summary>Picture, colour and id</summary>
        <Field label="Image"><ImageInput value={node.image} onChange={(image) => set({ image })} /></Field>
      <Field label="Slice colour"><ColorInput value={node.color} fallback="#1d2030" onChange={(color) => set({ color })} /></Field>
      <p className="muted small">id: <code>{node.id}</code></p>
      </details>
    </div>
  );
}
