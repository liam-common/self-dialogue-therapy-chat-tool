// ===== Inner Chat · reactions =====

const picker = $("#reactPicker");

function toggleReact(i, emoji, pid) {
  const m = state.messages[i];
  if (!m || m.system || !person(pid)) return;
  m.reacts = m.reacts || {};
  const arr = m.reacts[emoji] || [];
  const k = arr.indexOf(pid);
  if (k >= 0) arr.splice(k, 1); else arr.push(pid);
  if (arr.length) m.reacts[emoji] = arr; else delete m.reacts[emoji];
  refresh(i);
  // A part reacting counts as their turn: the chat moves on to the next part (or back to you).
  if (k < 0 && pid === state.current && pid !== meId() && $("#auto").checked) state.current = whoNext(pid, "");
  updateChrome();
}

function openPicker(btn, i) {
  const cur = person(state.current);
  if (!cur) return;
  closeMsgMenu();
  picker.innerHTML = "";
  picker.append(span("who", `as ${cur.name}`));
  REACTS.forEach((e) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = e; b.setAttribute("aria-label", e);
    b.onclick = () => { toggleReact(i, e, state.current); closePicker(); };
    picker.append(b);
  });
  picker.hidden = false;
  const r = btn.getBoundingClientRect(), w = picker.offsetWidth, h = picker.offsetHeight;
  picker.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
  picker.style.top = (r.top - h - 6 > 8 ? r.top - h - 6 : r.bottom + 6) + "px";
}
function closePicker() { picker.hidden = true; }
