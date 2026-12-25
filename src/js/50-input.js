// ===== Inner Chat · commands, who speaks next, sending =====

function runCommand(cmd, arg) {
  if (cmd === "join") { addPart(arg); return true; }
  if (cmd === "help") { openHelp(); return true; }
  if (cmd === "only" || cmd === "show") {
    if (!arg) { openView(); return true; }
    const hit = active().find((p) => p.name.toLowerCase() === arg.toLowerCase());
    if (hit) setView(hit.id); else toast("I don't know that name");
    return true;
  }
  if (cmd === "all") { setView(null); return true; }
  if (cmd === "style" || cmd === "styles") { openStyles(); return true; }
  if (cmd === "privacy") { openPriv(); return true; }
  if (cmd === "find" || cmd === "newpart") {
    if (active().length >= MAX_PEOPLE) { toast("That's the most the room can hold"); return true; }
    openFind(null);
    return true;
  }
  if (cmd === "notes" || cmd === "profile") {
    const q = arg.toLowerCase(), hit = arg ? active().find((p) => p.name.toLowerCase() === q) : person(state.current);
    if (!hit) toast("I don't know that name"); else openNotes(hit.id);
    return true;
  }
  if (cmd === "next" || cmd === "checkin") {
    if (!arg) { openNext(); return true; }
    if (/^(off|cancel|clear|none|remove)$/i.test(arg)) { clearNext(); return true; }
    const d = parseWhen(arg), n = state.next;
    if (!d) { toast("Try /next 6pm, /next in 2h or /next tomorrow 8am"); return true; }
    setNext(d, n ? n.parts : active().filter((p) => p.id !== meId()).map((p) => p.id), n ? n.note : "", n ? n.sound : true);
    return true;
  }
  if (cmd === "pause" || cmd === "break") { sys(arg ? `Break: ${arg}` : "Taking a break"); return true; }
  return false;
}

// Who speaks next:
//  - "@everyone" (or "Everyone, ...") starts a round: each part answers in turn, then it comes back to you
//  - people tagged with @ reply next, in the order they were tagged
//  - a line that starts with a name ("Anger, ...") hands the turn to that part
//  - otherwise you hand over to the part who last spoke, and a part hands back to you

// Everyone tagged with @ in this text, in the order they appear (never the sender; "@Health Worries" beats "@Health").
function taggedIn(text, from) {
  if (!text.includes("@")) return [];
  const spots = new Map();   // where the tag starts -> who
  active().filter((p) => p.id !== from).sort((a, b) => b.name.length - a.name.length).forEach((p) => {
    const re = new RegExp("@" + reEscape(p.name) + "(?![\\p{L}\\p{N}])", "giu");
    let m;
    while ((m = re.exec(text))) if (!isWordChar(text[m.index - 1]) && !spots.has(m.index)) spots.set(m.index, p.id);
  });
  const seen = new Set();
  return [...spots].sort((x, y) => x[0] - y[0]).map(([, id]) => id).filter((id) => !seen.has(id) && seen.add(id));
}

const ALL_RE = /(?:^|\n)[ \t]*(?:@?(?:everyone|everybody|all)(?:[ \t]+of[ \t]+you)?|you[ \t]+all)[ \t]*[,:]|@(?:everyone|everybody|all)(?![\p{L}\p{N}])/iu;
function whoNext(from, text) {
  const a = active(), self = meId();
  if (from !== self) state.lastPart = from;
  state.queue = (state.queue || []).filter((id) => id !== from && person(id) && !person(id).removed);
  let round = false;
  if (from === self && ALL_RE.test(text)) { state.queue = a.filter((p) => p.id !== self).map((p) => p.id); round = true; }
  const tagged = round ? [] : taggedIn(text, from);
  if (tagged.length) { state.queue = tagged.slice(1); if (from === self) state.lastPart = tagged[0]; return tagged[0]; }
  let best = null, at = -1;
  a.forEach((p) => {
    if (p.id === from) return;
    const n = reEscape(p.name);
    const re = new RegExp(`(?:^|\\n)[ \\t]*${n}[ \\t]*[,:]`, "giu");
    let m;
    while ((m = re.exec(text))) if (m.index >= at) { at = m.index; best = p.id; }
  });
  if (!round && best) { if (from === self) state.lastPart = best; return best; }
  if (state.queue.length) return state.queue.shift();
  if (from !== self) return self;
  const lp = person(state.lastPart);
  return lp && !lp.removed ? lp.id : ((a.find((p) => p.id !== self) || {}).id || self);
}

// Choosing a speaker by hand: skip anyone ahead of them in a round, or end the round.
function setSpeaker(id) {
  const k = state.queue.indexOf(id);
  state.queue = k >= 0 ? state.queue.slice(k + 1) : [];
  state.current = id;
}

function send() {
  const text = input.value.replace(/\s+$/, "");
  if (!text.trim() || !state.current) return;
  const cmd = text.match(/^\/(\w+)\s*([\s\S]*)$/);
  if (cmd && runCommand(cmd[1].toLowerCase(), cmd[2].trim())) {
    input.value = ""; resetBox(); updateChrome(); input.focus(); return;
  }
  if (viewPart) setView(null);   // writing brings you back to the whole conversation
  const from = state.current;
  push({ pid: from, text, time: new Date() });
  input.value = "";
  resetBox();
  if ($("#auto").checked) state.current = whoNext(from, text);
  else {                                   // turns are manual, but an @ tag is a clear request, so it still hands over
    const tags = taggedIn(text, from);
    if (tags.length) { state.queue = []; state.current = tags[0]; if (from === meId()) state.lastPart = tags[0]; }
  }
  updateChrome();
  input.focus();
}
