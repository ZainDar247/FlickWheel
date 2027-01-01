// Writes a WebM file with one VP9 track, with its length and an index, so players can show and jump to any time.
import { brand } from "../brand.mjs";
const num = (v, n) => { const b = Buffer.alloc(n); for (let i = n - 1; i >= 0; i--) { b[i] = v % 256; v = Math.floor(v / 256); } return b; };
const uint = (v) => num(v, v < 256 ? 1 : v < 65536 ? 2 : v < 2 ** 32 ? 4 : 6);
const size = (n) => { const b = num(n, 8); b[0] |= 1; return b; }; // always 8 bytes: simple, and positions can be worked out beforehand
const el = (id, ...c) => { const d = Buffer.concat(c.map((x) => (typeof x === "string" ? Buffer.from(x) : typeof x === "number" ? uint(x) : x))); return Buffer.concat([Buffer.from(id, "hex"), size(d.length), d]); };
const float = (v) => { const b = Buffer.alloc(8); b.writeDoubleBE(v); return b; };

/** @param chunks [microseconds, isKeyFrame, Buffer][] */
export function webm(chunks, width, height, ms) {
  const head = el("1a45dfa3", el("4286", 1), el("42f7", 1), el("42f2", 4), el("42f3", 8), el("4282", "webm"), el("4287", 2), el("4285", 2));
  const info = el("1549a966", el("2ad7b1", 1_000_000), el("4489", float(ms)), el("4d80", brand.name), el("5741", brand.name));
  const tracks = el("1654ae6b", el("ae", el("d7", 1), el("73c5", 1), el("9c", 0), el("83", 1), el("86", "V_VP9"), el("e0", el("b0", width), el("ba", height))));
  const clusters = [];
  for (const [us, key, data] of chunks) {
    const t = Math.round(us / 1000);
    if (key) clusters.push({ t, blocks: [] });
    const c = clusters.at(-1), h = Buffer.alloc(4);
    h[0] = 0x81; h.writeInt16BE(t - c.t, 1); h[3] = key ? 0x80 : 0;
    c.blocks.push(el("a3", h, data));
  }
  const body = clusters.map((c) => el("1f43b675", el("e7", num(c.t, 4)), ...c.blocks));
  const cues = (at) => { let p = at; return el("1c53bb6b", ...clusters.map((c, i) => { const q = el("bb", el("b3", num(c.t, 4)), el("b7", el("f7", 1), el("f1", num(p, 6)))); p += body[i].length; return q; })); };
  const before = info.length + tracks.length, len = cues(0).length;
  return Buffer.concat([head, el("18538067", info, tracks, cues(before + len), ...body)]);
}
