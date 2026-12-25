// ===== Inner Chat · identify a part =====

// ---------- help me identify a part ----------
const findDlg = $("#findDlg");
const FEELINGS = [["Anger", "Anger"], ["Sadness", "Sadness"], ["Fear or anxiety", "Fear"], ["Jealousy", "Jealousy"], ["Shame", "Shame"], ["Guilt", "Guilt"],
  ["Loneliness", "Loneliness"], ["Numbness", "Numbness"], ["An urge (to check, control, escape…)", "The Urge"], ["Something else", ""]];
const PLACES = ["Head", "Face", "Jaw", "Throat", "Neck", "Shoulders", "Chest", "Stomach", "Front of body", "Back", "Arms or hands", "Legs", "Whole body", "I can't find it"];
const NO_PLACE = "I can't find it";
const QUALITIES = ["tight", "heavy", "hot", "buzzing", "hollow", "sinking", "pressure", "tingling"];
let fd = null;
const freshFind = (second) => ({ step: 0, second: !!second, row: null, feeling: null, nameHint: "", words: "", places: [], otherPlace: "", quality: "", feel: null, name: "", says: "" });
const pending = new WeakMap();   // notes gathered for a row that hasn't been saved yet
function openFind(row) { fd = freshFind(); fd.row = row; openModal(findDlg); renderFind(); }

// "Face, Neck, down the front of my body (tight, hot)"
function whereText() {
  const spots = [...fd.places.filter((x) => x !== NO_PLACE), fd.otherPlace.trim()].filter(Boolean).join(", ");
  const q = fd.quality.trim();
  return spots && q ? `${spots} (${q})` : spots || q;
}

function renderFind() {
  const body = $("#findBody"); body.innerHTML = ""; $("#findErr").textContent = "";
  const S = fd.step;
  $("#findStep").textContent = `Step ${S + 1} of 4`;
  $("#findBack").style.visibility = S ? "visible" : "hidden";
  $("#findNext").textContent = S === 3 ? "Done" : S === 2 && fd.feel === "blend" ? "Continue anyway" : "Next";
  const mk = (label, on, fn, cls) => { const b = document.createElement("button"); b.type = "button"; b.className = (cls || "btn") + (on ? " sel" : ""); b.textContent = label; b.onclick = fn; return b; };
  const box = (...kids) => { const d = document.createElement("div"); d.className = "chipset"; d.append(...kids); return d; };
  const field = (label, key, ph) => {
    const l = document.createElement("label"); l.className = "field";
    const i = document.createElement("input"); i.type = "text"; i.maxLength = 120; i.autocomplete = "off"; i.placeholder = ph; i.value = fd[key];
    i.oninput = () => { fd[key] = i.value; };
    l.append(span("flabel", label), i); return l;
  };
  if (S === 0) {
    $("#findTitle").textContent = fd.second ? "Meet the part that stepped in" : "What's here right now?";
    $("#findHint").textContent = fd.second
      ? "Now notice the part that had an opinion about the first one. What is it feeling?"
      : "Think of something that's bothering you, or a feeling that keeps coming back. Just notice it.";
    body.append(box(...FEELINGS.map(([label, nm]) => mk(label, fd.feeling === label, () => { fd.feeling = fd.feeling === label ? null : label; fd.nameHint = fd.feeling ? nm : ""; renderFind(); }))),
      field("In your own words", "words", "e.g. a knot when I think about her new life"));
    const skip = document.createElement("button");
    skip.type = "button"; skip.className = "linkbtn"; skip.textContent = "I already know its name";
    skip.onclick = () => { fd.step = 3; renderFind(); };
    body.append(skip);
  } else if (S === 1) {
    $("#findTitle").textContent = "Where do you notice it in your body?";
    $("#findHint").textContent = "Scan slowly and notice where it shows up. Choose as many places as you like.";
    const f = field("What does it feel like?", "quality", "e.g. tight, heavy, hot…");
    const addWord = (w) => { const cur = fd.quality.split(",").map((x) => x.trim()).filter(Boolean); if (!cur.includes(w)) cur.push(w); fd.quality = cur.join(", "); f.querySelector("input").value = fd.quality; };
    const toggle = (pl) => {
      let a = fd.places.slice();
      if (a.includes(pl)) a = a.filter((x) => x !== pl); else a = pl === NO_PLACE ? [NO_PLACE] : a.filter((x) => x !== NO_PLACE).concat(pl);
      fd.places = a; renderFind();
    };
    body.append(box(...PLACES.map((pl) => mk(pl, fd.places.includes(pl), () => toggle(pl)))),
      field("Anywhere else?", "otherPlace", "e.g. down the front of my body"),
      box(...QUALITIES.map((w) => mk(w, false, () => addWord(w)))), f);
  } else if (S === 2) {
    $("#findTitle").textContent = "How do you feel toward it?";
    $("#findHint").textContent = "As you notice it right now, what is your own attitude toward this part? Go with the first answer.";
    const msgs = {
      open: "Good. You can meet this part from a calm, curious place.",
      blend: "That usually means another part has stepped in with an opinion. Ask it to step back and give you some room. It's welcome to stay and watch. Then choose again, or meet that other part first.",
      unsure: "That's fine. Take a breath and ask again. If you notice a judgement, it's probably another part."
    };
    [["open", "Curious, open, or caring"], ["blend", "Annoyed, scared, or I want it gone"], ["unsure", "I'm not sure"]]
      .forEach(([k, label]) => body.append(mk(label, fd.feel === k, () => { fd.feel = k; renderFind(); }, "btn choice")));
    if (fd.feel) {
      const m = document.createElement("div"); m.className = "fmsg"; m.textContent = msgs[fd.feel]; body.append(m);
      if (fd.feel === "blend") body.append(mk("Meet that other part first", false, () => { const row = fd.row; fd = freshFind(true); fd.row = row; renderFind(); }, "btn choice"));
    }
  } else {
    $("#findTitle").textContent = "Does it have a name?";
    $("#findHint").textContent = "Use whatever feels right. You can rename it later.";
    const where = whereText();
    if (where) { const m = document.createElement("div"); m.className = "fmsg"; m.textContent = `You noticed it: ${where}`; body.append(m); }
    body.append(field("Name", "name", "e.g. Fear, the Checker, Hurt"), field("If it could say one thing, what would it be?", "says", "e.g. “Don't let your guard down”"));
  }
}

function finishFind() {
  const name = fd.name.trim().slice(0, 40);
  const err = (t) => { $("#findErr").textContent = t; };
  if (!name) return err("Give it a name, even a temporary one.");
  const others = fd.row
    ? [...$("#peopleList").children].filter((r) => r !== fd.row).map((r) => r.querySelector("input").value.trim().toLowerCase())
    : active().map((p) => p.name.toLowerCase());
  if (others.includes(name.toLowerCase())) return err(`${name} is already in the room. Try another name.`);
  if (!fd.row && active().length >= MAX_PEOPLE) return err("That's the most the room can hold.");
  const where = whereText();
  const base = [fd.feeling && fd.feeling !== "Something else" ? fd.feeling : "", fd.words.trim()].filter(Boolean).join(": ");
  const first = [base, fd.says.trim() ? `says “${fd.says.trim()}”` : ""].filter(Boolean).join(", ");
  const notes = {}; if (where) notes.where = where; if (first) notes.first = first;
  if (!fd.row) {   // started from the chat: bring the part straight in
    const p = { id: uid++, name, color: state.people.length % 6, removed: false };
    if (Object.keys(notes).length) p.notes = notes;
    state.people.push(p);
    findDlg.close();
    sys(`${p.name} joined the conversation`);
    state.queue = []; state.current = meId(); state.lastPart = p.id;
    if (!state.messages.some((m) => !m.system)) renderLog();   // refresh the "alone" welcome text
    updateChrome();
    input.focus();
    return;
  }
  const inp = fd.row.querySelector("input");
  inp.value = name;
  if (Object.keys(notes).length) pending.set(fd.row, notes); else pending.delete(fd.row);
  findDlg.close();
  inp.focus();
}
$("#findCancel").onclick = () => findDlg.close();
$("#findBack").onclick = () => { if (fd.step) { fd.step--; renderFind(); } };
$("#findNext").onclick = () => {
  if (fd.step === 3) return finishFind();
  if (fd.step === 2 && !fd.feel) { $("#findErr").textContent = "Pick the one that's closest."; return; }
  fd.step++;
  if (fd.step === 3 && !fd.name && fd.nameHint) fd.name = fd.nameHint;
  renderFind();
};
