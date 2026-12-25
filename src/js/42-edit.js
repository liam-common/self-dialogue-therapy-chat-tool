// ===== Inner Chat · fixing a mistake: change who said something, or delete it =====
// Each message has a small ⋯ button beside its ☺. It opens a short menu: pick who really said it, or delete it.
// Deleting is immediate, with Undo for a few seconds (no "are you sure" box in the way).

const msgMenu = $("#msgMenu");
let menuMsg = null, menuBtn = null;   // the menu is about this message object (not a position, which can shift)
let undoBox = null, undoT;

// The message shown just above message i (in the one-part view that's that part's previous message).
function shownPrev(i) {
  if (!viewPart) return state.messages[i - 1];
  for (let j = i - 1; j >= 0; j--) { const m = state.messages[j]; if (!m.system && m.pid === viewPart) return m; }
  return null;
}
function resetLastShown() {
  lastShown = null;
  for (let j = state.messages.length - 1; j >= 0; j--) {
    const m = state.messages[j];
    if (!viewPart || (!m.system && m.pid === viewPart)) { lastShown = m; break; }
  }
}
// After a message is taken out or put back, the ones below it move up or down a place.
function shiftIndexes(from, by) {
  for (const x of msgs.children) if (x.dataset.i !== undefined && Number(x.dataset.i) >= from) x.dataset.i = Number(x.dataset.i) + by;
}

function changeSpeaker(m, pid) {
  const i = state.messages.indexOf(m), who = person(pid);
  if (i < 0 || !who || m.pid === pid) return;
  m.pid = pid;
  if (m === lastRealMessage() && pid !== meId()) state.lastPart = pid;   // so "who replies next" follows the correction
  if (viewPart) renderLog();                                             // it may no longer belong in this one-part view
  else {
    refresh(i);
    const next = state.messages[i + 1];
    if (next && !next.system) refresh(i + 1);                            // its grouping with the message above may change
  }
  save();
  toast(`Now said by ${who.name}`);
}

function deleteMessage(m) {
  const i = state.messages.indexOf(m);
  if (i < 0 || m.system) return;
  const earlier = i < sessionFrom;
  state.messages.splice(i, 1);
  if (earlier) sessionFrom--;
  const hasReal = state.messages.some((x) => !x.system);
  if (viewPart || !hasReal) renderLog();
  else {
    const old = $(`.msg[data-i="${i}"]`, msgs);
    if (old) old.remove();
    shiftIndexes(i, -1);
    resetLastShown();
    const next = state.messages[i];
    if (next && !next.system) refresh(i);
  }
  save();
  undoBox = { m, i, earlier };
  clearTimeout(undoT); undoT = setTimeout(() => { undoBox = null; }, 8000);
  toast("Message deleted", { label: "Undo", run: undoDelete });
}

function undoDelete() {
  if (!undoBox) return;
  const { m, i, earlier } = undoBox;
  undoBox = null; clearTimeout(undoT);
  const at = Math.min(i, state.messages.length);
  const wasEmpty = !!$(".empty", msgs);
  state.messages.splice(at, 0, m);
  if (earlier) sessionFrom++;
  if (viewPart || wasEmpty) renderLog();
  else {
    shiftIndexes(at, 1);
    const e = msgEl(m, shownPrev(at), at, meId());
    const next = $(`.msg[data-i="${at + 1}"]`, msgs);
    if (next) next.before(e); else msgs.append(e);
    resetLastShown();
    const after = state.messages[at + 1];
    if (after && !after.system) refresh(at + 1);
    if (!next) scrollEnd();
  }
  save();
  toast("Message restored");
}

// ---------- the ⋯ menu ----------
function closeMsgMenu(returnFocus) {
  if (msgMenu.hidden) return;
  msgMenu.hidden = true;
  if (returnFocus && menuBtn && menuBtn.isConnected) menuBtn.focus();
  menuMsg = null; menuBtn = null;
}

function toggleMsgMenu(btn, m) {
  if (!msgMenu.hidden && menuBtn === btn) { closeMsgMenu(); return; }
  closePicker();
  menuMsg = m; menuBtn = btn;
  const people = active(), labels = chipLabels(people);
  msgMenu.textContent = "";
  if (people.length > 1) {
    msgMenu.append(span("mhead", "Who said this?"));
    people.forEach((p) => {
      const b = el("button", "mwho" + (p.id === m.pid ? " on" : ""));
      b.type = "button"; b.dataset.p = p.color;
      b.setAttribute("role", "menuitemradio"); b.setAttribute("aria-checked", String(p.id === m.pid));
      b.append(badge(labels.get(p.id)), span("mname", p.name));
      b.onclick = () => { closeMsgMenu(); changeSpeaker(m, p.id); };
      msgMenu.append(b);
    });
    msgMenu.append(el("hr"));
  }
  const del = el("button", "mdel", "Delete this message");
  del.type = "button"; del.setAttribute("role", "menuitem");
  del.onclick = () => { closeMsgMenu(); deleteMessage(m); };
  msgMenu.append(del);
  msgMenu.hidden = false;
  const r = btn.getBoundingClientRect(), w = msgMenu.offsetWidth, h = msgMenu.offsetHeight;
  msgMenu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px";
  msgMenu.style.top = (r.bottom + 6 + h < innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + "px";
  (msgMenu.querySelector(".on") || del).focus({ preventScroll: true });
}

msgMenu.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMsgMenu(true); return; }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const items = [...msgMenu.querySelectorAll("button")], k = items.indexOf(document.activeElement);
  items[(k + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
  e.preventDefault();
});
document.addEventListener("click", (e) => { if (!msgMenu.hidden && !msgMenu.contains(e.target)) closeMsgMenu(); });
log.addEventListener("scroll", () => closeMsgMenu());
addEventListener("resize", () => closeMsgMenu());
