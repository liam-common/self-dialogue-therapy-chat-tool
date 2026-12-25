// ===== Inner Chat · buttons and small controls =====

// ---------- misc controls ----------
$("#clearBtn").onclick = () => {
  if (!state.messages.some((m) => !m.system)) { toast("Already empty"); return; }
  if (!confirm(state.keep ? "Clear the whole conversation, including the copy saved on this device? This can't be undone." : "Clear the whole conversation? This can't be undone.")) return;
  state.messages = [];
  sessionFrom = 0; viewPart = null;
  state.current = meId();
  renderLog(); updateChrome();
  toast("Conversation cleared");
};

$("#peopleBtn").onclick = openPeople;
$("#viewBtn").onclick = openView;
$("#viewCancel").onclick = () => viewDlg.close();
$("#helpBtn").onclick = openHelp;
$("#helpClose").onclick = () => helpDlg.close();
const privDlg = $("#privDlg");
function netNote() { $("#netNote").textContent = `(Right now your browser says you're ${navigator.onLine ? "online" : "offline"}, and either way this page works the same.)`; }
function openPriv() { netNote(); openModal(privDlg); privDlg.scrollTop = 0; }
addEventListener("online", netNote); addEventListener("offline", netNote);
$("#privBtn").onclick = openPriv;
$("#privMore").onclick = openPriv;
$("#privClose").onclick = () => privDlg.close();
helpDlg.addEventListener("click", (e) => { if (e.target === helpDlg) helpDlg.close(); });
$("#styleBtn").onclick = () => openStyles();
$("#styleClose").onclick = () => styleDlg.close();
$("#send").onclick = send;
input.addEventListener("input", autosize);
input.addEventListener("keydown", (e) => {
  if (mentionKey(e)) return;
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); send(); }   // 229: Safari reports the Enter that confirms IME text this way
});
$("#nudgeBtn").onclick = () => {
  const cur = person(state.current); if (!cur) return;
  sys(`${cur.name} sent a nudge!`);
  const app = $("#app"); app.classList.remove("nudging"); void app.offsetWidth; app.classList.add("nudging");
};

// Warn before the tab closes, because closing erases the conversation.
window.addEventListener("beforeunload", (e) => {
  if (!state.keep && state.messages.some((m) => !m.system)) { e.preventDefault(); e.returnValue = ""; }
});

setInterval(() => { tick(); if (state.theme === "irc") invalidate("people"); }, 15000);   // reminder clock, IRC status-bar clock
