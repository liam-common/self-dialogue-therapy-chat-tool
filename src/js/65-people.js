// ===== Inner Chat · people dialog =====

// ---------- people dialog ----------
function rowPlaceholders() {
  [...$("#peopleList").children].forEach((row, i) => {
    row.querySelector("input").placeholder =
      i === 0 ? "Your name (e.g. Me)" : i === 1 ? "A part of you (e.g. Jealousy)" : "Another part (e.g. Fear)";
    row.querySelector(".rm").style.visibility = $("#peopleList").children.length > 2 ? "visible" : "hidden";
    row.querySelector(".idb").style.display = i === 0 || row.dataset.id ? "none" : "";
  });
}

function addRow(name = "", id = "") {
  const row = document.createElement("div");
  row.className = "prow";
  row.dataset.id = id;
  const inp = document.createElement("input");
  inp.type = "text"; inp.maxLength = 40; inp.value = name; inp.autocomplete = "off";
  const rm = document.createElement("button");
  rm.type = "button"; rm.className = "btn rm"; rm.textContent = "✕"; rm.setAttribute("aria-label", "Remove");
  rm.onclick = () => { row.remove(); rowPlaceholders(); };
  const idb = document.createElement("button");
  idb.type = "button"; idb.className = "btn idb"; idb.textContent = "Identify";
  idb.title = "Not sure who's there? Answer a few gentle questions to find out";
  idb.onclick = () => openFind(row);
  row.append(inp, idb, rm);
  $("#peopleList").append(row);
  rowPlaceholders();
  return inp;
}

function openPeople(addNew) {
  const first = !state.people.length;
  $("#peopleList").innerHTML = "";
  $("#peopleErr").textContent = "";
  $("#peopleNote").textContent = ""; $("#peopleNote").className = "hint";
  if (first) { addRow(); addRow(); }
  else active().forEach((p) => addRow(p.name, p.id));
  $("#dlgTitle").textContent = first ? "Who's in the conversation?" : "People";
  $("#dlgOk").textContent = first ? "Start" : "Save";
  $("#dlgCancel").style.display = first ? "none" : "";
  $("#startOver").style.display = first ? "none" : "";
  $("#keep").checked = state.keep;
  openModal(dlg);
  if (addNew === true && !first && $("#peopleList").children.length < MAX_PEOPLE) addRow().focus();
  else $("#peopleList input").focus();
}

$("#addPerson").onclick = () => { if ($("#peopleList").children.length < MAX_PEOPLE) addRow().focus(); };
$("#addPart").onclick = () => { if (active().length < 2) openFind(null); else openPeople(true); };
$("#nextBtn").onclick = () => openNext();
$("#ciChange").onclick = () => openNext();
$("#ciStart").onclick = startCheckin;
$("#ciSnooze").onclick = () => {
  if (!state.next) return;
  state.next.at = Date.now() + 15 * 60000; state.next.alerted = false;
  document.title = "Inner Chat"; updateChrome(); toast("Snoozed for 15 minutes");
};
$("#nextCancel").onclick = () => nextDlg.close();
$("#nextRemove").onclick = () => { nextDlg.close(); clearNext(); };
$("#nextChips").addEventListener("click", (e) => {
  const q = e.target.dataset && e.target.dataset.q;
  if (!q) return;
  const clock = (h) => { const d = new Date(); d.setHours(h, 0, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); return d; };
  const d = { "30m": () => new Date(Date.now() + 30 * 60000), "1h": () => new Date(Date.now() + 3600000), "2h": () => new Date(Date.now() + 7200000), eve: () => clock(18), morn: () => clock(8) }[q]();
  $("#nextAt").value = toLocalInput(d);
});
$("#nextIcs").onclick = () => {
  const at = $("#nextAt").value ? new Date($("#nextAt").value) : null;
  if (!at || isNaN(at)) { $("#nextErr").textContent = "Pick a time first."; return; }
  download("check-in.ics", "text/calendar;charset=utf-8", icsFor(at));
};
$("#nextForm").onsubmit = (e) => {
  e.preventDefault();
  const v = $("#nextAt").value, at = v ? new Date(v) : null;
  if (!at || isNaN(at) || at.getTime() <= Date.now()) { $("#nextErr").textContent = "Pick a time in the future."; return; }
  const parts = [...$("#nextParts").querySelectorAll("input:checked")].map((x) => Number(x.value));
  nextDlg.close();
  setNext(at, parts, $("#nextNote").value.trim(), $("#nextSound").checked);
};
document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
document.addEventListener("click", (e) => { if (!picker.contains(e.target)) closePicker(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closePicker(); $("#moreMenu").open = false; $("#exportMenu").open = false; } });
log.addEventListener("scroll", closePicker);

// When the message box or speaker bar grows (a second row of names, a multi-line message), the chat area
// gets shorter. If you were reading the latest message, keep it in view instead of letting it slide under.
// We work out "were you at the bottom?" from the height before the change, so a stray scroll event can't confuse it.
let logH = log.clientHeight;
if (window.ResizeObserver) new ResizeObserver(() => {
  const h = log.clientHeight;
  if (h === logH) return;
  const gapBefore = log.scrollHeight - log.scrollTop - logH;
  logH = h;
  if (gapBefore < 40) log.scrollTop = log.scrollHeight;
}).observe(log);
$("#startOver").onclick = () => {
  if (!confirm("Wipe everything, including the names and any copy saved on this device? This can't be undone.")) return;
  state.people = []; state.messages = []; state.current = null; state.lastPart = null; state.next = null; state.queue = []; state.keep = false; uid = 1; sessionFrom = 0; viewPart = null; document.title = "Inner Chat";
  clearStore(); dlg.close(); renderLog(); updateChrome(); openPeople();
};
$("#dlgCancel").onclick = () => dlg.close();
dlg.addEventListener("cancel", (e) => { if (!state.people.length) e.preventDefault(); });
$("#dlgStyle").onclick = () => openStyles();

$("#peopleForm").onsubmit = (e) => {
  e.preventDefault();
  const entries = [...$("#peopleList").children]
    .map((r) => ({ id: Number(r.dataset.id) || null, name: r.querySelector("input").value.trim(), row: r }))
    .filter((x) => x.name);
  if (entries.length < 1) { $("#peopleErr").textContent = "Add your name to begin."; return; }
  const lower = entries.map((x) => x.name.toLowerCase());
  if (new Set(lower).size !== lower.length) { $("#peopleErr").textContent = "Each name needs to be different."; return; }

  const keep = new Set(entries.filter((x) => x.id).map((x) => x.id));
  active().forEach((p) => { if (!keep.has(p.id)) { p.removed = true; sys(`${p.name} left the conversation`); } });
  let found = null;
  entries.forEach((x) => {
    if (x.id) {
      const p = person(x.id);
      if (p.name !== x.name) { sys(`${p.name} is now known as ${x.name}`); p.name = x.name; }
    } else {
      const p = { id: uid++, name: x.name, color: state.people.length % 6, removed: false };
      const nt = pending.get(x.row);
      if (nt) { p.notes = nt; found = p; }
      state.people.push(p);
      sys(`${p.name} joined the conversation`);
    }
  });
  if (!person(state.current) || person(state.current).removed) state.current = null;
  state.keep = $("#keep").checked;
  dlg.close();
  if (!state.current) state.current = meId();
  if (viewPart && (!person(viewPart) || person(viewPart).removed)) viewPart = null;
  renderLog();
  updateChrome();
  if (found) state.lastPart = found.id;
  input.focus();
};
