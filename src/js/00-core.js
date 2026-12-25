// ===== Inner Chat · core: helpers, constants, state, saving =====
// Everything lives in `state`, in memory. Nothing is stored unless the person ticks "Keep this conversation on
// this device" (then it goes to this browser's localStorage only). No cookies, no network.

const KEY = "innerchat.v1";
const MAX_PEOPLE = 30, GAP_MS = 30 * 60 * 1000;

// ---------- tiny DOM helpers ----------
const $ = (s, root = document) => root.querySelector(s);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const span = (cls, text) => el("span", cls, text);
const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isWordChar = (c) => !!c && /[\p{L}\p{N}]/u.test(c);
const openModal = (d) => { if (!d.open) d.showModal(); };   // showModal() throws if the dialog is already open
const log = $("#log"), msgs = $("#msgs"), input = $("#input"), dlg = $("#peopleDlg"), helpDlg = $("#helpDlg");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- state ----------
const state = { people: [], messages: [], current: null, theme: "modern", keep: false, lastPart: null, next: null, queue: [] };
let uid = 1;
let viewPart = null;     // when set, the chat shows only this person's messages
let sessionFrom = 0;     // messages before this index came from earlier sessions

const active = () => state.people.filter((p) => !p.removed);
const person = (id) => state.people.find((p) => p.id === id);
const meId = () => (active()[0] || {}).id;

// ---------- batching: several changes in one click become one screen update and one save ----------
const dirty = new Set();
let flushQueued = false;
function invalidate(...keys) {
  keys.forEach((k) => dirty.add(k));
  if (!flushQueued) { flushQueued = true; queueMicrotask(flush); }
}
function flush() {
  flushQueued = false;
  const d = new Set(dirty);
  dirty.clear();
  if (d.has("people")) renderPeople();
  if (d.has("bars")) renderBars();
  if (d.has("save")) flushSave();
}
const save = () => invalidate("save");
const updateChrome = () => invalidate("people", "bars", "save");

// ---------- styles ----------
const THEMES = {
  modern: { title: (n) => list(n), roster: "In this chat", as: "Speaking as", ph: (n) => `Message as ${n}…` },
  letters:{ title: (n) => n.join("  ·  "), roster: "", as: "Writing as", ph: (n) => `Write as ${n}…` },
  aol:    { title: (n) => `${(n.length > 1 ? n.slice(1) : n).join(", ")} - Instant Message`, roster: "Buddy List", as: "Speaking as", ph: () => "" },
  sms:    { title: () => "Inbox", roster: "", as: "", ph: () => "Write message" },
  zen:    { title: (n) => n.join("  ·  "), roster: "", as: "", ph: (n) => `Write as ${n}…` },
  msn:    { title: (n) => `${(n.length > 1 ? n.slice(1) : n).join(", ")} - Conversation`, roster: "", as: "Talking as", ph: (n) => `${n} says…` },
  irc:    { title: (n) => `#inner-self  |  Topic: ${n.join(" ↔ ")}  |  nothing is logged`, roster: "[Users #inner-self]", as: "", ph: () => "" },
  matrix: { title: (n) => `wake up, ${n[0]}…`, roster: "// connected", as: "", ph: (n) => `transmitting as ${n.toLowerCase()}…` }
};
const STYLE_INFO = {
  modern: { name: "Modern", note: "Clean message bubbles" },
  zen: { name: "Zen", note: "Quiet paper and ink" },
  letters: { name: "Letters", note: "Handwritten pages" },
  msn: { name: "MSN", note: "Messenger windows" },
  aol: { name: "AOL", note: "Instant messages, 1999" },
  sms: { name: "SMS", note: "Old phone screen" },
  irc: { name: "IRC", note: "Terminal channel" },
  matrix: { name: "Matrix", note: "Green code rain" }
};
/*@THUMBS@*/

// ---------- text helpers ----------
const hhmm = (d) => d.toTimeString().slice(0, 5);
const list = (n) => (n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " & " + n[n.length - 1]);
const dayLabel = (d) => d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
function gapText(a, b) {
  if (a.toDateString() !== b.toDateString()) return b.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const mins = Math.round((b - a) / 60000), h = Math.floor(mins / 60), r = mins % 60;
  return (h ? h + " h" : "") + (h && r ? " " : "") + (r || !h ? r + " min" : "") + " later";
}
const grapheme = (str) => { try { return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(str)][0].segment; } catch { return [...str][0]; } };
const gcount = (str) => { try { return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(str)].length; } catch { return [...str].length; } };

// ---------- part profiles ----------
const REACTS = ["👍", "❤️", "🫂", "🙏", "👂", "🤔", "✋"];
const NOTE_FIELDS = [
  ["symbol", "Symbol", "e.g. 🔥"],
  ["age", "How old it feels", "e.g. about 8"],
  ["where", "Where I feel it", "e.g. tight in my chest"],
  ["job", "Its job", "e.g. keeps me from getting hurt"],
  ["afraid", "What it's afraid of", "e.g. being walked over"],
  ["needs", "What it needs", "e.g. to be heard before bed"],
  ["first", "How it first showed up", "e.g. a rush of anger at the photos"]
];
const NOTE_LABELS = { symbol: "symbol", where: "feels it", first: "first showed up", age: "age", job: "job", afraid: "afraid of", needs: "needs", role: "role" };
const ROLES = [["", "Not sure yet"], ["manager", "Manager: keeps things under control"], ["firefighter", "Firefighter: acts fast to numb or distract"], ["exile", "Exile: young, carries pain"]];
const noteBits = (p) => Object.keys(NOTE_LABELS).filter((k) => p.notes && p.notes[k]).map((k) => `${NOTE_LABELS[k]}: ${p.notes[k]}`);
const hasNotes = (p) => noteBits(p).length > 0;
const cleanNotes = (n) => {
  const o = {};
  if (n && typeof n === "object") Object.keys(NOTE_LABELS).forEach((k) => { if (typeof n[k] === "string" && n[k].trim()) o[k] = n[k].slice(0, k === "symbol" ? 8 : 200); });
  return Object.keys(o).length ? o : null;
};
const tip = (p) => `Speak as ${p.name}` + (hasNotes(p) ? "\n" + noteBits(p).join("\n") : "");

// Short badge text for each person: their symbol if they have one, otherwise initials
// ("Jealousy" -> J, "Health Worries" -> HW). If two collide, only those two get longer (Je / Ju).
function chipLabels(a) {
  const words = a.map((p) => p.name.trim().split(/\s+/).map((w) => [...w]));
  const sym = (p) => (p.notes && p.notes.symbol ? grapheme(p.notes.symbol) : null);
  const ks = a.map(() => 1);
  const make = (i) => {
    const w = words[i];
    const head = w[0].slice(0, ks[i]).map((c, j) => (j ? c.toLocaleLowerCase() : c.toLocaleUpperCase())).join("");
    return w.length > 1 ? head + w[1][0].toLocaleUpperCase() : head;
  };
  for (let r = 0; r < 12; r++) {
    const L = a.map((p, i) => (sym(p) ? null : make(i)));
    let changed = false;
    L.forEach((l, i) => { if (l && L.filter((x) => x === l).length > 1 && ks[i] < words[i][0].length) { ks[i]++; changed = true; } });
    if (!changed) break;
  }
  return new Map(a.map((p, i) => [p.id, sym(p) || make(i)]));
}
const badge = (label) => { const e = span("av", label); e.dataset.n = Math.min(gcount(label), 3); return e; };

// ---------- saving (only when the person opts in) ----------
let owns = false;   // true once this tab has written (or loaded) the saved copy, so it never deletes another tab's
function flushSave() {
  try {
    if (state.keep && state.people.length) {
      localStorage.setItem(KEY, JSON.stringify({ people: state.people, messages: state.messages, current: state.current, theme: state.theme, lastPart: state.lastPart, next: state.next, uid }));
      owns = true;
    } else if (owns) { localStorage.removeItem(KEY); owns = false; }
  } catch {
    if (state.keep) {
      state.keep = false;
      $("#keepNote").hidden = true;
      toast("Couldn't save on this device (the browser blocked it). Your chat is still here. Use Export to keep a copy.");
    }
  }
}
function clearStore() { try { localStorage.removeItem(KEY); } catch {} owns = false; }

// A saved copy might be damaged or from an older version, so check everything before trusting it.
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!d || typeof d !== "object" || !Array.isArray(d.people)) return false;
    const people = d.people.filter((p) => p && Number.isFinite(p.id) && typeof p.name === "string" && p.name.trim()).map((p) => {
      const o = { id: p.id, name: p.name.slice(0, 40), color: Number.isInteger(p.color) ? ((p.color % 6) + 6) % 6 : 0, removed: !!p.removed };
      const n = cleanNotes(p.notes); if (n) o.notes = n;
      return o;
    });
    if (!people.some((p) => !p.removed)) return false;
    const ids = new Set(people.map((p) => p.id));
    const messages = (Array.isArray(d.messages) ? d.messages : []).filter((m) => m && typeof m.text === "string" && (m.system || ids.has(m.pid))).map((m) => {
      const o = { text: m.text, time: new Date(m.time) };
      if (isNaN(o.time)) o.time = new Date();
      if (m.system) { o.system = true; return o; }
      o.pid = m.pid;
      if (m.reacts && typeof m.reacts === "object") {
        const r = {};
        REACTS.forEach((e) => { if (Array.isArray(m.reacts[e])) { const a = m.reacts[e].filter((id) => ids.has(id)); if (a.length) r[e] = a; } });
        if (Object.keys(r).length) o.reacts = r;
      }
      return o;
    });
    const nx = d.next && Number.isFinite(d.next.at) && Array.isArray(d.next.parts)
      ? { at: d.next.at, parts: d.next.parts.filter((id) => ids.has(id)), note: String(d.next.note || "").slice(0, 120), sound: d.next.sound !== false, alerted: !!d.next.alerted } : null;
    state.people = people; state.messages = messages; state.next = nx; state.keep = true; state.queue = [];
    state.theme = STYLE_INFO[d.theme] ? d.theme : "modern";
    state.lastPart = ids.has(d.lastPart) ? d.lastPart : null;
    uid = Math.max(Number(d.uid) || 1, ...people.map((p) => p.id + 1));
    state.current = ids.has(d.current) && !person(d.current).removed ? d.current : meId();
    owns = true;
    return true;
  } catch { return false; }
}

// ---------- toast ----------
let toastT;
function toast(msg, action) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.toggle("act", !!action);
  if (action) {
    const b = el("button", "toastbtn", action.label);
    b.type = "button";
    b.onclick = () => { t.classList.remove("show"); action.run(); };
    t.append(b);
  }
  t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), action ? 8000 : 1800);
}
