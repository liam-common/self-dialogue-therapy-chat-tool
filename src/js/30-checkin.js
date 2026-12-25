// ===== Inner Chat · check-ins =====

// ---------- check-ins (reconvening) ----------
const nextDlg = $("#nextDlg");
const z2 = (n) => String(n).padStart(2, "0");
const toLocalInput = (d) => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}T${z2(d.getHours())}:${z2(d.getMinutes())}`;
const sameDay = (a, b) => a.toDateString() === b.toDateString();

function whenLabel(d) {
  const now = new Date(), tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const day = sameDay(d, now) ? "today" : sameDay(d, tom) ? "tomorrow" : d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
  return `${day} ${hhmm(d)}`;
}
function dur(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  return [d ? d + " d" : "", h ? h + " h" : "", !d && (m || !h) ? m + " min" : ""].filter(Boolean).join(" ");
}
const waiting = (n) => (n ? n.parts.map(person).filter((p) => p && !p.removed).map((p) => p.name) : []);

// "6pm", "18:30", "in 2h", "in 45 min", "tomorrow 8am", "tonight 9"
function parseWhen(str) {
  const t = str.toLowerCase().trim(), now = new Date();
  let m = t.match(/^in\s+(\d+(?:\.\d+)?)\s*(m|min|mins|minutes?|h|hr|hrs|hours?)$/);
  if (m) {
    const d = new Date(now.getTime() + parseFloat(m[1]) * (m[2][0] === "h" ? 3600000 : 60000));
    return isNaN(d) || d.getTime() - now.getTime() > 366 * 864e5 ? null : d;   // invalid or more than a year away
  }
  m = t.match(/^(?:(tomorrow|tmrw|today|tonight|this evening|this morning)\s+)?(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  const w = m[1] || "";
  let h = +m[2];
  const min = +(m[3] || 0), ap = m[4];
  if (!ap && m[3] === undefined && !/tonight|evening/.test(w)) return null;
  if (ap) { if (h < 1 || h > 12) return null; h = (h % 12) + (ap === "pm" ? 12 : 0); }
  else if (/tonight|evening/.test(w) && h < 12) h += 12;
  if (h > 23 || min > 59) return null;
  const d = new Date(now); d.setHours(h, min, 0, 0);
  if (w === "tomorrow" || w === "tmrw") d.setDate(d.getDate() + 1);
  else if (d <= now) { if (w === "today") return null; d.setDate(d.getDate() + 1); }
  return d;
}

function chime() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [523.25, 659.25, 783.99].forEach((f, k) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + k * 0.35;
      o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.start(t); o.stop(t + 1.5);
    });
    setTimeout(() => ac.close(), 3000);
  } catch {}
}

function renderBar() {
  const bar = $("#checkin"), n = state.next;
  if (!n) { bar.hidden = true; return; }
  const due = Date.now() >= n.at, who = waiting(n), verb = who.length > 1 ? "have" : "has";
  bar.hidden = false;
  bar.classList.toggle("due", due);
  $("#checkinText").textContent = due
    ? `⏰ Time to check in${who.length ? `. ${list(who)} ${verb} been waiting` : ""}`
    : `⏰ Next check-in ${whenLabel(new Date(n.at))} · in ${dur(n.at - Date.now())}${who.length ? ` · ${list(who)} waiting` : ""}`;
  $("#ciStart").hidden = !due; $("#ciSnooze").hidden = !due;
  $("#ciChange").textContent = due ? "Reschedule" : "Change";
}

function tick() {
  const n = state.next;
  if (!n) return;
  if (Date.now() >= n.at) {
    document.title = "⏰ Time to check in";
    if (!n.alerted) { n.alerted = true; if (n.sound) chime(); save(); }
  }
  renderBar();
}

function setNext(at, parts, note, sound) {
  state.next = { at: at.getTime(), parts, note, sound, alerted: false };
  document.title = "Inner Chat";
  const who = waiting(state.next);
  sys(`Check-in set for ${whenLabel(at)}${who.length ? `. Parked until then: ${list(who)}` : ""}${note ? ` (“${note}”)` : ""}`);
  updateChrome();
}

function clearNext(quiet) {
  if (!state.next) { if (!quiet) toast("No check-in is set"); return; }
  state.next = null;
  document.title = "Inner Chat";
  if (!quiet) sys("Check-in removed");
  updateChrome();
}

function startCheckin() {
  const ps = state.next ? state.next.parts.map(person).filter((p) => p && !p.removed) : [];
  const who = ps.map((p) => p.name);
  state.next = null;
  document.title = "Inner Chat";
  sys(`Reconvened${who.length ? `: ${list(who)}` : ""}`);
  ps.forEach((p) => { if (p.notes && p.notes.needs) sys(`${p.name} needs: ${p.notes.needs}`); });
  state.queue = []; state.current = meId();
  updateChrome();
  input.focus();
}

function openNext(prefill) {
  const n = state.next, self = meId();
  $("#nextErr").textContent = "";
  const at = prefill || (n ? new Date(n.at) : null);
  $("#nextAt").value = at ? toLocalInput(at) : "";
  $("#nextNote").value = n ? n.note : "";
  $("#nextSound").checked = n ? n.sound : true;
  const box = $("#nextParts"); box.innerHTML = "";
  active().filter((p) => p.id !== self).forEach((p) => {
    const l = document.createElement("label"); l.dataset.p = p.color;
    const c = document.createElement("input"); c.type = "checkbox"; c.value = p.id; c.checked = n ? n.parts.includes(p.id) : true;
    l.append(c, document.createTextNode(p.name)); box.append(l);
  });
  $("#nextRemove").style.display = n ? "" : "none";
  openModal(nextDlg);
  nextDlg.scrollTop = 0;
}

function icsFor(at) {
  const f = (d) => `${d.getUTCFullYear()}${z2(d.getUTCMonth() + 1)}${z2(d.getUTCDate())}T${z2(d.getUTCHours())}${z2(d.getUTCMinutes())}${z2(d.getUTCSeconds())}Z`;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Inner Chat//EN", "BEGIN:VEVENT", `UID:${Date.now()}@inner-chat`, `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(at)}`, `DTEND:${f(new Date(at.getTime() + 20 * 60000))}`, "SUMMARY:Check in with myself",
    "BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:Check in with myself", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";
}
