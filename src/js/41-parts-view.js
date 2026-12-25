// ===== Inner Chat · adding a part, one part's words, help =====

function addPart(raw) {
  const name = raw.trim().slice(0, 40);
  if (!name) return toast("Type a name, e.g. /join Fear");
  if (active().some((p) => p.name.toLowerCase() === name.toLowerCase())) return toast(`${name} is already here`);
  if (active().length >= MAX_PEOPLE) return toast("That's the most the room can hold");
  const p = { id: uid++, name, color: state.people.length % 6, removed: false };
  state.people.push(p);
  sys(`${p.name} joined the conversation`);
}

const viewDlg = $("#viewDlg");
function openView() {
  const box = $("#viewList"); box.innerHTML = "";
  const counts = new Map();
  state.messages.forEach((m) => { if (!m.system) counts.set(m.pid, (counts.get(m.pid) || 0) + 1); });
  active().forEach((p) => {
    const n = counts.get(p.id) || 0;
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn choice"; b.disabled = n === 0;
    b.append(span("vname", p.name), span("vcount", String(n)));
    b.onclick = () => { viewDlg.close(); setView(p.id); };
    box.append(b);
  });
  openModal(viewDlg);
}
function openHelp() { openModal(helpDlg); helpDlg.scrollTop = 0; }
