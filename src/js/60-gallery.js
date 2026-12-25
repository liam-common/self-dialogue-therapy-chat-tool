// ===== Inner Chat · style gallery =====
// Plain pre-rendered thumbnails (STYLE_IMG), so opening the gallery is light on every browser.

const styleDlg = $("#styleDlg");

function openStyles() {
  const grid = $("#styleGrid");
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const frag = document.createDocumentFragment();
  Object.keys(STYLE_INFO).forEach((t) => {
    const card = el("div", "scard" + (t === state.theme ? " cur" : ""));
    const view = el("div", "sview");
    const img = new Image();
    img.alt = ""; img.draggable = false;
    img.src = STYLE_IMG[dark && STYLE_IMG[t + "Dark"] ? t + "Dark" : t];
    view.append(img);
    const pick = el("button", "spick");
    pick.type = "button";
    pick.append(span("sname", STYLE_INFO[t].name + (t === state.theme ? " · current" : "")), span("snote", STYLE_INFO[t].note));
    pick.setAttribute("aria-label", `${STYLE_INFO[t].name}: ${STYLE_INFO[t].note}`);
    card.append(view, pick);
    card.onclick = () => { setTheme(t); styleDlg.close(); input.focus(); };
    frag.append(card);
  });
  grid.textContent = "";
  grid.append(frag);
  openModal(styleDlg);
  styleDlg.scrollTop = 0;
  const cur = $(".scard.cur .spick", grid);
  if (cur) cur.focus({ preventScroll: true });
}
styleDlg.addEventListener("close", () => { $("#styleGrid").textContent = ""; });
