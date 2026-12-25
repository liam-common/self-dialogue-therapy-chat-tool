// ===== Inner Chat · profile dialog =====

// ---------- notes dialog ----------
const noteDlg = $("#noteDlg");
let noteFor = null;
function openNotes(id) {
  const p = person(id);
  if (!p || p.removed || p.id === meId()) return toast("Choose a part first");
  noteFor = p.id;
  $("#noteTitle").textContent = `${p.name}'s profile`;
  $("#noteTitle").style.color = `var(--p${p.color})`;
  const box = $("#noteFields"); box.innerHTML = "";
  const top = document.createElement("div"); top.className = "frow";   // symbol and age sit side by side
  NOTE_FIELDS.forEach(([k, label, ph]) => {
    const l = document.createElement("label"); l.className = "field" + (k === "symbol" ? " narrow" : "");
    const i = document.createElement("input"); i.type = "text"; i.maxLength = k === "symbol" ? 8 : 200; i.autocomplete = "off"; i.placeholder = ph; i.dataset.k = k; i.value = (p.notes && p.notes[k]) || "";
    l.append(span("flabel", label), i);
    (k === "symbol" || k === "age" ? top : box).append(l);
  });
  box.prepend(top);
  const l = document.createElement("label"); l.className = "field";
  const sel = document.createElement("select"); sel.dataset.k = "role";
  ROLES.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.append(o); });
  sel.value = (p.notes && p.notes.role) || "";
  l.append(span("flabel", "Kind of part"), sel); box.append(l);
  openModal(noteDlg); noteDlg.scrollTop = 0;
}
$("#notesBtn").onclick = () => openNotes(state.current);
$("#noteCancel").onclick = () => noteDlg.close();
$("#noteClear").onclick = () => { const p = person(noteFor); if (p) { delete p.notes; updateChrome(); } noteDlg.close(); };
$("#noteForm").onsubmit = (e) => {
  e.preventDefault();
  const p = person(noteFor); if (!p) return noteDlg.close();
  const n = {};
  $("#noteFields").querySelectorAll("[data-k]").forEach((el) => { const v = el.value.trim(); if (v) n[el.dataset.k] = v; });
  if (Object.keys(n).length) p.notes = n; else delete p.notes;
  noteDlg.close();
  updateChrome();
  toast("Profile saved");
};
