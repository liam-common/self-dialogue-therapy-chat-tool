// ===== Inner Chat · export and parts files =====

// ---------- export ----------
function stamp() {
  const d = new Date(), z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`;
}

function asText(msgs = state.messages, scoped = false) {
  const names = active().map((p) => p.name);
  const lines = [
    `Inner Chat: ${list(names)}`,
    `Exported ${new Date().toLocaleString()}${scoped ? " (this session only)" : ""}`,
    "-".repeat(48), ""
  ];
  const pn = active().filter(hasNotes);
  if (pn.length) { lines.push("About the parts:"); pn.forEach((p) => lines.push(`  ${p.name}: ${noteBits(p).join(" · ")}`)); lines.push(""); }
  let day = "";
  msgs.forEach((m) => {
    const t = new Date(m.time);
    if (t.toDateString() !== day) {
      if (day) lines.push("");
      day = t.toDateString();
      lines.push(`--- ${dayLabel(t)} ---`);
    }
    if (m.system) { lines.push(`[${hhmm(t)}] * ${m.text}`); return; }
    const prefix = `[${hhmm(t)}] ${person(m.pid).name}: `;
    const pad = " ".repeat(prefix.length);
    m.text.split("\n").forEach((l, i) => lines.push(l ? (i ? pad : prefix) + l : ""));
    Object.entries(m.reacts || {}).forEach(([e, ids]) => lines.push(pad + "↳ " + e + " " + ids.map((id) => person(id).name).join(", ")));
  });
  return lines.join("\n") + "\n";
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function asHtml(msgs = state.messages, scoped = false) {
  const names = active().map((p) => p.name);
  const pal = ["#0a84ff", "#e0245e", "#28a745", "#e07c00", "#9b51e0", "#0fa3b1"];
  const me = meId();
  const partsHtml = (() => {
    const pn = active().filter(hasNotes);
    return pn.length ? `<div class="parts">${pn.map((p) => `<div style="--c:${pal[p.color]}"><b>${esc(p.name)}</b> ${esc(noteBits(p).join(" · "))}</div>`).join("")}</div>` : "";
  })();
  const rx = (m) => {
    const k = Object.entries(m.reacts || {});
    return k.length ? `<div class="r">${k.map(([e, ids]) => `<span>${esc(e)} ${esc(ids.map((id) => person(id).name).join(", "))}</span>`).join("")}</div>` : "";
  };
  const rows = msgs.map((m) => {
    if (m.system) return `<div class="sys">${esc(m.text)} · ${hhmm(m.time)}</div>`;
    const p = person(m.pid);
    return `<div class="m${p.id === me ? " me" : ""}" style="--c:${pal[p.color]}"><div class="n">${esc(p.name)} <span>${hhmm(m.time)}</span></div><div class="t">${esc(m.text)}</div>${rx(m)}</div>`;
  });
  let day = "";
  const body = rows.map((r, i) => {
    const t = new Date(msgs[i].time);
    const head = t.toDateString() !== day ? (day = t.toDateString(), `<div class="sys">— ${esc(dayLabel(t))} —</div>\n`) : "";
    return head + r;
  }).join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(list(names))}</title><style>
:root{--bg:#fff;--fg:#1c1c1e;--mu:#8e8e93;--bu:#e9e9eb}
@media (prefers-color-scheme:dark){:root{--bg:#121214;--fg:#f2f2f7;--bu:#26262a}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:720px;margin:0 auto;padding:24px 16px;display:flex;flex-direction:column;gap:6px}
h1{font-size:20px;margin:0}.meta{color:var(--mu);font-size:13px;margin-bottom:16px}
.m{max-width:78%;align-self:flex-start}.m.me{align-self:flex-end;text-align:right}
.n{font-size:12px;font-weight:600;color:var(--c);margin:6px 12px 2px}.n span{color:var(--mu);font-weight:400}
.t{display:inline-block;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;padding:8px 14px;border-radius:18px;background:color-mix(in srgb,var(--c) 16%,var(--bu))}
.me .t{background:var(--c);color:#fff}.sys{align-self:center;color:var(--mu);font-size:12px;margin:8px 0}
.parts{margin:0 0 18px;font-size:13px;color:var(--mu)}.parts div{margin:3px 0}.parts b{color:var(--c)}
.r{display:flex;gap:10px;flex-wrap:wrap;margin:3px 8px 0;font-size:12px;color:var(--mu)}.me .r{justify-content:flex-end}
</style></head><body><main><h1>${esc(list(names))}</h1><div class="meta">Exported ${esc(new Date().toLocaleString())}${scoped ? " (this session only)" : ""}</div>
${partsHtml}
${body}
</main></body></html>`;
}

function download(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch {
    const ta = document.createElement("textarea");
    ta.value = t; document.body.append(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove();
    if (!ok) throw new Error("copy failed");
  }
}

// Which messages an export covers: this session only, or everything
function exportScope() {
  const el = document.querySelector("input[name=expscope]:checked");
  return !$("#exportScope").hidden && el && el.value === "session"
    ? { msgs: state.messages.slice(sessionFrom), scoped: true } : { msgs: state.messages, scoped: false };
}
function refreshScope() {
  const real = (a) => a.filter((m) => !m.system).length;
  const before = real(state.messages.slice(0, sessionFrom)), now = real(state.messages.slice(sessionFrom));
  $("#exportScope").hidden = before === 0;
  $("#scopeSession").textContent = `This session only (${now} message${now === 1 ? "" : "s"})`;
  $("#scopeAll").textContent = `Whole conversation (${before + now})`;
  // Default to this session once there is something in it; until then there is nothing to export but the whole conversation
  document.querySelector(`input[name=expscope][value=${now > 0 ? "session" : "all"}]`).checked = true;
}
$("#exportMenu summary").addEventListener("click", refreshScope);   // ready before the menu appears
$("#exportMenu").addEventListener("toggle", () => { if ($("#exportMenu").open) refreshScope(); });

// Just the parts and their profiles (never any messages), to load next time
function savePartsFile() {
  const a = active();
  if (a.length < 2) { toast("Add a part first"); return; }
  const data = { app: "inner-chat-parts", version: 1, saved: new Date().toISOString(), me: a[0].name, parts: a.slice(1).map((p) => ({ name: p.name, notes: p.notes || {} })) };
  download(`inner-chat-parts-${stamp()}.json`, "application/json", JSON.stringify(data, null, 2));
}
function readPartsFile(file) {
  const note = (t, bad) => { const n = $("#peopleNote"); n.textContent = t; n.className = bad ? "err" : "hint"; };
  if (!file) return;
  if (file.size > 1e6) return note("That file is too big to be a parts file.", true);
  const r = new FileReader();
  r.onerror = () => note("Couldn't read that file.", true);
  r.onload = () => {
    let d; try { d = JSON.parse(r.result); } catch { return note("That doesn't look like a parts file.", true); }
    if (!d || d.app !== "inner-chat-parts" || !Array.isArray(d.parts)) return note("That isn't a parts file from Inner Chat.", true);
    const rows = () => [...$("#peopleList").children];
    const has = (n) => rows().some((x) => x.querySelector("input").value.trim().toLowerCase() === n.toLowerCase());
    if (typeof d.me === "string" && d.me.trim() && !state.people.length) {
      const first = rows()[0];
      if (first && !first.querySelector("input").value.trim()) first.querySelector("input").value = d.me.trim().slice(0, 40);
    }
    let added = 0, skipped = 0;
    d.parts.forEach((p) => {
      const name = p && typeof p.name === "string" ? p.name.trim().slice(0, 40) : "";
      if (!name) return;
      if (has(name)) { skipped++; return; }
      let row = rows().slice(1).find((x) => !x.dataset.id && !x.querySelector("input").value.trim());   // reuse an empty box
      if (!row) { if (rows().length >= MAX_PEOPLE) { skipped++; return; } row = addRow().parentElement; }
      row.querySelector("input").value = name;
      const nt = cleanNotes(p.notes); if (nt) pending.set(row, nt);
      added++;
    });
    note(added ? `Loaded ${added} part${added === 1 ? "" : "s"}${skipped ? ` (${skipped} skipped: already here or no room)` : ""}. Press ${state.people.length ? "Save" : "Start"} to use ${added === 1 ? "it" : "them"}.` : "Nothing new to load from that file.", false);
  };
  r.readAsText(file);
}
$("#loadParts").onclick = () => $("#partsFile").click();
$("#partsFile").onchange = (e) => { readPartsFile(e.target.files[0]); e.target.value = ""; };

document.querySelectorAll("[data-export]").forEach((b) => b.onclick = async () => {
  $("#exportMenu").open = false;
  const kind = b.dataset.export;
  if (kind === "parts") { savePartsFile(); return; }
  const { msgs, scoped } = exportScope();
  if (!msgs.some((m) => !m.system)) { toast(scoped ? "Nothing from this session yet" : "Nothing to export yet"); return; }
  if (kind === "txt") download(`inner-chat-${stamp()}.txt`, "text/plain;charset=utf-8", asText(msgs, scoped));
  if (kind === "html") download(`inner-chat-${stamp()}.html`, "text/html;charset=utf-8", asHtml(msgs, scoped));
  if (kind === "copy") { try { await copyText(asText(msgs, scoped)); toast("Copied to clipboard"); } catch { toast("Couldn't copy. Try Save as text instead"); } }
});
document.addEventListener("click", (e) => { if (!$("#exportMenu").contains(e.target)) $("#exportMenu").open = false; if (!$("#moreMenu").contains(e.target)) $("#moreMenu").open = false; });
$("#moreMenu .menu-panel").addEventListener("click", (e) => { if (e.target.closest("button")) $("#moreMenu").open = false; });
$("#auto").onchange = updateChrome;
// On touch screens, tap a message to reveal its react button.
log.addEventListener("click", (e) => {
  const m = e.target.closest(".msg");
  if (!m || m.classList.contains("system") || e.target.closest("button")) return;
  const was = m.classList.contains("tapped");
  log.querySelectorAll(".msg.tapped").forEach((x) => x.classList.remove("tapped"));
  if (!was) m.classList.add("tapped");
});
