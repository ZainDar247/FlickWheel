/** What an item types: the shortcut it presses, or the text and pictures it pastes. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ImagePlus, X } from "lucide-react";
import { bridge } from "../lib/bridge";
import { useImage } from "../ui/useImage";

/** "Ctrl+Shift+N" from a key that was pressed, or null while only Ctrl, Shift or Alt is down. */
export function pressed(e: KeyboardEvent): string | null {
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return null;
  const k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : e.code || e.key;
  return [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt", e.metaKey && "Win", k].filter(Boolean).join("+");
}

export function KeysInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [rec, setRec] = useState(false), put = useRef(onChange);
  put.current = onChange;
  useEffect(() => {
    if (!rec) return;
    const h = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); const k = pressed(e); if (k) { put.current(k); setRec(false); } };
    const off = () => setRec(false);
    addEventListener("keydown", h, true); addEventListener("blur", off); // a shortcut of Windows itself takes the window away
    return () => { removeEventListener("keydown", h, true); removeEventListener("blur", off); };
  }, [rec]);
  return (
    <span className="row">
      <input value={rec ? "Press the keys now…" : value} readOnly={rec} placeholder="Such as Ctrl+Shift+N" aria-label="Shortcut to press" spellCheck={false} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className={"btn apps-btn" + (rec ? " primary" : "")} onClick={() => setRec(!rec)}>{rec ? "Cancel" : "Record"}</button>
    </span>
  );
}

function Thumb({ src, remove }: { src: string; remove: () => void }) {
  const url = useImage(src), name = src.split(/[\\/]/).pop();
  return <figure>{url ? <img src={url} alt={name} /> : <span>?</span>}<button type="button" aria-label={`Remove ${name}`} title={`Remove ${name}`} onClick={remove}><X size={13} strokeWidth={2.4} /></button></figure>;
}

interface Paste { text?: string; images?: string[] }
export function PasteEditor({ value, onChange }: { value: Paste; onChange: (v: Paste) => void }) {
  const [err, setErr] = useState<string | null>(null), images = value.images ?? [];
  const set = (p: Paste) => { const v = { ...value, ...p }; onChange({ ...(v.text ? { text: v.text } : {}), ...(v.images?.length ? { images: v.images } : {}) }); };
  const add = async () => {
    setErr(null);
    const f = await bridge.pickFile({ extensions: ["png", "jpg", "jpeg", "gif", "bmp"], title: "Choose a picture" });
    if (!f) return;
    if (!/\.(png|jpe?g|gif|bmp)$/i.test(f)) return setErr("Only PNG, JPG, GIF and BMP pictures can be pasted.");
    try { set({ images: [...images, await bridge.importImage(f)] }); } catch (e) { setErr((e as Error).message); }
  };
  return (
    <div className="paste">
      <textarea rows={5} value={value.text ?? ""} aria-label="Text to paste" placeholder={"Kind regards,\nSam Example"} onChange={(e) => set({ text: e.target.value })} />
      <div className="paste-pics">{images.map((s, i) => <Thumb key={s + i} src={s} remove={() => set({ images: images.filter((_, j) => j !== i) })} />)}<button type="button" className="btn" onClick={() => void add()}><ImagePlus size={16} /> Add a picture…</button></div>
      {err && <p className="field-hint warn">{err}</p>}
      <p className="field-hint">The text comes first, then each picture. Not for passwords: this is kept in your settings file, where it can be read.</p>
    </div>
  );
}

/** For the designs that have room for one line: says what there is, and opens the rest. */
export function SheetButton({ text, title, children }: { text: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false), dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) dialog.current!.showModal(); }, [open]);
  return (
    <>
      <button type="button" className="btn steps-btn" title={text} onClick={() => setOpen(true)}><span>{text}</span></button>
      {open && createPortal(
        <dialog ref={dialog} className="help apps steps-dialog" aria-label={title} onKeyDown={(e) => e.stopPropagation()} onClose={(e) => { if (e.target === dialog.current) setOpen(false); }} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
          <div className="help-head"><h3>{title}</h3><button type="button" className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={() => dialog.current?.close()}><X size={18} /></button></div>
          <div className="steps-body">{children}</div>
          <div className="steps-foot"><span /><button type="button" className="btn primary" onClick={() => dialog.current?.close()}>Done</button></div>
        </dialog>, document.body)}
    </>
  );
}
