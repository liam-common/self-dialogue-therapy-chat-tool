// ===== Inner Chat · rendering: the chat log, the speaker bar, the people list, styles =====

// ---------- keeping the newest message in view ----------
// The chat scrolls inside #log, whose column is reversed in CSS, so the browser itself keeps the bottom pinned when
// anything changes size (window, speaker bar, message box, text wrapping). A few engines can't do that natively;
// for those we fall back to pinning with JavaScript.
const reverseScrollWorks = (() => {
  try {
    const o = el("div"), c = el("div");
    o.style.cssText = "position:fixed;left:-99px;top:0;width:20px;height:20px;overflow:auto;display:flex;flex-direction:column-reverse";
    c.style.cssText = "flex:none;height:80px";
    o.append(c); document.body.append(o);
    o.scrollTop = -10;
    const ok = o.scrollTop < 0;
    o.remove();
    return ok;
  } catch { return false; }
})();
let legacy = window.__legacyScroll === true || !reverseScrollWorks;
let scrollQueued = false, stick = true;   // stick: (fallback only) keep following the newest message
const scrollNow = () => { log.scrollTop = legacy ? log.scrollHeight : 0; };
const atEnd = () => (legacy ? log.scrollHeight - log.scrollTop - log.clientHeight < 40 : log.scrollTop > -40);
// Measuring the speaker bar or the message box briefly changes their height. In the fallback that can nudge the
// scroll position, so remember "was at the end" first and restore it afterwards.
const keepEnd = (fn) => { const was = legacy && atEnd(); fn(); if (was) scrollNow(); };

let fallbackOn = false;
function useFallback() {
  legacy = true;
  document.documentElement.classList.add("legacy-scroll");
  if (fallbackOn || !window.ResizeObserver) return;
  fallbackOn = true;
  let seenH = 0, seenS = 0;
  // a scroll that isn't caused by a size change or by our own snap is the reader moving: remember whether they are at the end
  log.addEventListener("scroll", () => { if (!scrollQueued && log.clientHeight === seenH && log.scrollHeight === seenS) stick = atEnd(); });
  const ro = new ResizeObserver(() => { if (stick) scrollNow(); seenH = log.clientHeight; seenS = log.scrollHeight; });
  ro.observe(log); ro.observe(msgs);
}
if (legacy) useFallback();

// Self-check: right after the first few messages, confirm the newest one really is in view. If this engine claims
// it can anchor to the bottom but doesn't, switch to the fallback.
let canaryChecks = 0;
function canary() {
  if (legacy || canaryChecks++ > 6) return;
  const last = msgs.lastElementChild;
  if (!last || log.scrollHeight <= log.clientHeight + 4) return;
  if (last.getBoundingClientRect().bottom > log.getBoundingClientRect().bottom + 2) { useFallback(); scrollNow(); }
}
const scrollEnd = () => {   // "show the newest message": once per frame, so it shares the layout the browser does anyway
  stick = true;
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; scrollNow(); canary(); });
};

// ---------- messages ----------
// A message's text, with any @tag of someone in the room picked out in that person's colour
let mentionRe = null, mentionNames = "";
function textSpan(text) {
  const s = span("text", "");
  if (!text.includes("@")) { s.textContent = text; return s; }
  const names = state.people.map((p) => p.name).sort((a, b) => b.length - a.length);
  const key = names.join("\u0000");
  if (key !== mentionNames) { mentionNames = key; mentionRe = new RegExp("@(?:" + names.map(reEscape).concat(["everyone", "everybody", "all"]).join("|") + ")(?![\\p{L}\\p{N}])", "giu"); }
  mentionRe.lastIndex = 0;
  let last = 0, m;
  while ((m = mentionRe.exec(text))) {
    if (isWordChar(text[m.index - 1])) continue;            // part of a longer word, e.g. an email address
    if (m.index > last) s.append(text.slice(last, m.index));
    const who = state.people.find((p) => p.name.toLowerCase() === m[0].slice(1).toLowerCase());
    const tag = span("mention", m[0]);
    if (who) tag.dataset.p = who.color;
    s.append(tag);
    last = m.index + m[0].length;
  }
  s.append(text.slice(last));
  return s;
}

function msgEl(m, prev, i, me) {
  const e = el("div", "msg");
  e.dataset.i = i;
  const t = span("time", hhmm(m.time));
  if (m.system) { e.classList.add("system"); e.append(t, span("text", m.text)); return e; }
  const p = person(m.pid);
  e.dataset.p = p.color;
  if (p.id === me) e.classList.add("me");
  if (prev && !prev.system && prev.pid === m.pid) e.classList.add("cont");
  const add = el("button", "react-add", "☺");
  add.type = "button"; add.title = "React"; add.setAttribute("aria-label", "React to this message");
  add.onclick = (ev) => { ev.stopPropagation(); openPicker(add, Number(e.dataset.i)); };
  const more = el("button", "react-add msg-more", "⋯");
  more.type = "button"; more.title = "Change who said this, or delete it"; more.setAttribute("aria-label", "Change who said this, or delete this message"); more.setAttribute("aria-haspopup", "menu");
  more.onclick = (ev) => { ev.stopPropagation(); toggleMsgMenu(more, m); };
  const line = el("div", "line");
  line.append(textSpan(m.text), add, more);
  e.append(t, span("nick", p.name), line);
  const kinds = Object.keys(m.reacts || {});
  if (kinds.length) {
    const box = el("div", "reacts");
    const speaker = person(state.current);
    kinds.forEach((k) => {
      const names = m.reacts[k].map((id) => person(id).name).join(", ");
      const b = el("button", "react", `${k} ${names}`);
      b.type = "button"; b.title = `${names} reacted with ${k}. Click to add or remove ${speaker ? speaker.name : "yours"}`;
      b.onclick = () => toggleReact(Number(e.dataset.i), k, state.current);
      box.append(b);
    });
    e.append(box);
  }
  return e;
}

function emptyEl() {
  const d = el("div", "empty");
  const solo = active().length < 2;
  d.innerHTML = "<strong>Take your time.</strong>" + (solo ? "Write whatever is here. When a part of you shows up, press <b>Find a part</b>. " : "Say whatever comes up. ") +
    (state.keep ? "It's saved on this device only." : "Closing this tab erases it.") + " Nothing is ever sent anywhere." +
    (solo ? "<small><b>More</b> has extras, and <code>/help</code> explains.</small>" : "<small>Pick who is speaking below, or type <b>@</b> to tag someone and they reply next. <b>More</b> has extras, and <code>/help</code> explains.</small>");
  return d;
}

const KEEP_LIVE = 60;      // the newest messages are always laid out; older ones only when scrolled into view
let lastShown = null;      // the message above a new one in a filtered view (for grouping)
function renderLog() {
  const me = meId(), frag = document.createDocumentFragment();
  const shown = [];
  state.messages.forEach((m, i) => { if (!viewPart || (!m.system && m.pid === viewPart)) shown.push(i); });
  if (viewPart) {
    const p = person(viewPart);
    const head = el("div", "viewhead");
    const all = el("button", "linkbtn", "Show everyone");
    all.type = "button"; all.onclick = () => setView(null);
    head.append(span("vtext", `Only ${p ? p.name : "this part"}'s messages (${shown.length})`), all);
    frag.append(head);
  }
  if (!shown.some((i) => !state.messages[i].system)) {
    if (viewPart) frag.append(el("div", "empty", `Nothing from ${person(viewPart) ? person(viewPart).name : "this part"} yet.`));
    else frag.append(emptyEl());
  }
  let prev = null;
  shown.forEach((i, k) => {
    const e = msgEl(state.messages[i], viewPart ? prev : state.messages[i - 1], i, me);
    if (k < shown.length - KEEP_LIVE) e.classList.add("old");
    frag.append(e);
    prev = state.messages[i];
  });
  lastShown = prev;
  msgs.textContent = "";
  msgs.append(frag);
  scrollEnd();
}
function setView(id) { viewPart = id; renderLog(); }

let freshEl = null, freshT = 0;   // only the newest message fades in
function appendMessage(i) {
  const m = state.messages[i];
  if (viewPart && (m.system || m.pid !== viewPart)) return;     // saved, but not part of the filtered view
  if (!m.system) { const e = $(".empty", msgs); if (e) e.remove(); }
  const e = msgEl(m, viewPart ? lastShown : state.messages[i - 1], i, meId());
  if (freshEl) freshEl.classList.remove("fresh");
  freshEl = e; e.classList.add("fresh");
  clearTimeout(freshT); freshT = setTimeout(() => e.classList.remove("fresh"), 800);
  msgs.append(e);
  const aged = msgs.children[msgs.children.length - 1 - KEEP_LIVE];
  if (aged) aged.classList.add("old");
  lastShown = m;
  scrollEnd();
}

function refresh(i) {   // redraw one message (after a reaction or an edit)
  const old = $(`.msg[data-i="${i}"]`, msgs), m = state.messages[i];
  if (!old || !m) return;
  const n = msgEl(m, shownPrev(i), i, meId());
  if (old.classList.contains("old")) n.classList.add("old");
  old.replaceWith(n);
}

function lastRealMessage() {
  for (let i = state.messages.length - 1; i >= 0; i--) if (!state.messages[i].system) return state.messages[i];
  return null;
}
function push(m) {
  if (!m.system) {
    const last = lastRealMessage();
    if (last && m.time - new Date(last.time) > GAP_MS) sys(gapText(new Date(last.time), m.time));
  }
  state.messages.push(m);
  appendMessage(state.messages.length - 1);
  save();
}
const sys = (text) => push({ system: true, text, time: new Date() });

// ---------- speaker bar, people list, title ----------
const setText = (e, t) => { if (e.textContent !== t) e.textContent = t; };
let peopleKey = "";

function renderPeople() {
  const th = THEMES[state.theme], a = active(), cur = person(state.current), names = a.map((p) => p.name);
  setText($("#title"), names.length ? th.title(names) : "Inner Chat");
  $("#title").title = $("#title").textContent;
  setText($("#rosterHead"), th.roster);
  setText($("#asLabel"), th.as);
  $("#asLabel").style.display = th.as ? "" : "none";

  // roster and speaker chips are only rebuilt when something they show has changed
  const labels = chipLabels(a), away = state.next ? state.next.parts : [];
  const key = JSON.stringify([state.theme, state.current, state.queue, away, a.map((p) => [p.id, p.name, p.color, labels.get(p.id), tip(p)])]);
  if (key !== peopleKey) {
    peopleKey = key;
    const roster = document.createDocumentFragment(), chips = document.createDocumentFragment();
    a.forEach((p) => {
      const d = el("div", "ruser" + (p.id === state.current ? " speaking" : "") + (away.includes(p.id) ? " away" : ""));
      d.dataset.p = p.color; d.title = tip(p);
      d.append(badge(labels.get(p.id)), span("rname", p.name));
      d.onclick = () => { setSpeaker(p.id); updateChrome(); input.focus(); };
      roster.append(d);

      const b = el("button", "turn" + (p.id === state.current ? " on" : "") + (state.queue.includes(p.id) ? " queued" : ""));
      b.type = "button"; b.dataset.p = p.color; b.title = tip(p);
      b.setAttribute("aria-pressed", String(p.id === state.current));
      b.setAttribute("aria-label", p.name + (p.id === state.current ? " (speaking)" : ""));
      b.append(badge(labels.get(p.id)), span("tname", p.name));
      if (state.queue[0] === p.id) b.append(span("tag", "next"));
      b.onclick = () => { setSpeaker(p.id); updateChrome(); input.focus(); };
      chips.append(b);
    });
    $("#roster").textContent = ""; $("#roster").append(roster);
    $("#turns").textContent = ""; $("#turns").append(chips);
    scheduleFit();
  }

  if (cur) $(".composer").dataset.p = cur.color;
  setText($("#addPart"), a.length < 2 ? "Find a part" : "+ Part");
  const nb = $("#notesBtn");
  nb.hidden = !cur || cur.id === meId();
  if (cur) setText(nb, `✎ ${cur.name}'s profile${hasNotes(cur) ? " •" : ""}`);
  const ph = cur ? th.ph(cur.name) : "";
  if (input.placeholder !== ph) input.placeholder = ph;
  setText($("#statusbar"), cur ? `[${hhmm(new Date())}] [${cur.name}(+i)] [2:#inner-self(+nt)] [Act: ${a.length}]` : "");
}

function renderBars() {
  renderBar();
  $("#keepNote").hidden = !state.keep;
  $("#manualNote").hidden = $("#auto").checked;
}

// Keep every name on screen: one line of full names, then two lines of full names, then initials for whoever
// isn't speaking, then initials over two lines.
let fitQueued = false;
function scheduleFit() { if (!fitQueued) { fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitTurns(); }); } }
function fitTurns() { keepEnd(fitTurnsNow); }
function fitTurnsNow() {
  const bar = $("#turns");
  const rows = () => new Set([...bar.children].map((c) => c.offsetTop)).size;
  const steps = [["", () => bar.scrollWidth <= bar.clientWidth + 1], ["wrap", () => rows() <= 2], ["compact", () => bar.scrollWidth <= bar.clientWidth + 1], ["compact wrap", () => true]];
  for (const [cls, fits] of steps) {
    bar.classList.remove("compact", "wrap");
    if (cls) bar.classList.add(...cls.split(" "));
    if (fits()) break;
  }
  bar.parentElement.classList.toggle("crowded", bar.classList.contains("wrap"));
}
addEventListener("resize", scheduleFit);

// ---------- style ----------
function setTheme(t) {
  state.theme = t;
  document.body.className = "t-" + t;
  $("#dlgStyle").textContent = `${STYLE_INFO[t].name} · change`;
  $("#styleBtn").title = `Style: ${STYLE_INFO[t].name}. Change the look of the chat`;
  rainFor(t);
  updateChrome();
}

// ---------- message box ----------
function smsCount() {
  if (state.theme !== "sms") return;
  const n = input.value.length, pages = Math.max(1, Math.ceil(n / 160));
  $("#smsCount").textContent = (n === 0 ? 160 : 160 - ((n - 1) % 160 + 1)) + (pages > 1 ? "/" + pages : "");
}
function resetBox() { input.style.height = ""; smsCount(); hideMentions(); }   // after sending: back to one line, no measuring needed
function autosize() {
  smsCount();
  keepEnd(() => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight + 2, parseFloat(getComputedStyle(input).maxHeight) || 160) + "px";   // the box never takes more than a quarter of a short window
  });
}
