// ===== Inner Chat · @ tags: pick someone and they reply next =====
// Typing "@" in the message box opens a short list of who can be tagged. Whoever is tagged replies next, in the order
// they were tagged (see taggedIn / whoNext in 50-input.js).

const mentionList = $("#mentions");
let mentionItems = [], mentionSel = 0, mentionStart = -1;

// Is the caret inside "@something" (at the start of a word)?
function mentionContext() {
  const pos = input.selectionStart;
  if (input.selectionEnd !== pos) return null;
  const m = input.value.slice(0, pos).match(/(?:^|\s)@([^@\n]{0,40})$/);
  return m ? { start: pos - m[1].length - 1, partial: m[1] } : null;
}

function mentionChoices(partial) {
  const q = partial.toLowerCase(), labels = chipLabels(active());
  const items = active().filter((p) => p.id !== state.current && p.name.toLowerCase().startsWith(q))
    .map((p) => ({ name: p.name, p, badge: labels.get(p.id) }));
  if ("everyone".startsWith(q) && active().length > 2) items.push({ name: "everyone", note: "each part replies in turn" });
  return items;
}

function hideMentions() { mentionList.hidden = true; mentionItems = []; mentionStart = -1; }

function drawMentions() {
  const frag = document.createDocumentFragment();
  mentionItems.forEach((it, i) => {
    const b = el("button", "mitem");
    b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(i === mentionSel));
    if (it.p) { b.dataset.p = it.p.color; b.append(badge(it.badge)); }
    else { b.classList.add("all"); b.append(badge("All")); }
    b.append(span("mname", it.name));
    if (it.note) b.append(span("mnote", it.note));
    b.onmousedown = (e) => e.preventDefault();             // keep the cursor in the message box
    b.onclick = () => pickMention(i);
    frag.append(b);
  });
  mentionList.textContent = "";
  mentionList.append(frag);
  const sel = mentionList.children[mentionSel];
  if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: "nearest" });
}

function updateMentions() {
  const ctx = mentionContext();
  const items = ctx ? mentionChoices(ctx.partial) : [];
  // nothing left to pick once the one possible name has been typed in full
  if (!items.length || (items.length === 1 && items[0].name.toLowerCase() === ctx.partial.toLowerCase())) { hideMentions(); return; }
  if (!mentionItems.length || mentionStart !== ctx.start) mentionSel = 0;
  mentionItems = items; mentionStart = ctx.start;
  mentionSel = Math.min(mentionSel, items.length - 1);
  drawMentions();
  mentionList.hidden = false;
}

function pickMention(i) {
  const it = mentionItems[i];
  if (!it) return;
  const caret = input.selectionStart, v = input.value;
  const rest = v.slice(caret), gap = /^\s/.test(rest) ? "" : " ";   // exactly one space after the tag
  input.value = v.slice(0, mentionStart) + "@" + it.name + gap + rest;
  const pos = mentionStart + it.name.length + 2;
  hideMentions();
  input.setSelectionRange(pos, pos);
  input.focus();
  autosize();
}

// Called from the message box's keydown handler; returns true when the key was used by the list
function mentionKey(e) {
  if (mentionList.hidden || e.isComposing || e.keyCode === 229) return false;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    mentionSel = (mentionSel + (e.key === "ArrowDown" ? 1 : -1) + mentionItems.length) % mentionItems.length;
    drawMentions(); e.preventDefault(); return true;
  }
  if (e.key === "Tab") { e.preventDefault(); pickMention(mentionSel); return true; }
  if (e.key === "Enter") {
    const ctx = mentionContext(), it = mentionItems[mentionSel];
    if (ctx && it && it.name.toLowerCase() === ctx.partial.toLowerCase()) return false;   // the name is already complete: Enter sends
    e.preventDefault(); pickMention(mentionSel); return true;
  }
  if (e.key === "Escape") { e.preventDefault(); hideMentions(); return true; }
  return false;
}

input.addEventListener("input", updateMentions);
input.addEventListener("click", updateMentions);
input.addEventListener("keyup", (e) => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) updateMentions(); });
input.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== input) hideMentions(); }, 120));
