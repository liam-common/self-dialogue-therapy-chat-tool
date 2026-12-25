// ===== Inner Chat · start-up =====

let restored = load();
if (restored) sessionFrom = state.messages.length;
try {
  setTheme(state.theme);
  renderLog();
  flush();
  tick();
} catch (err) {
  // a saved copy that still can't be drawn: start fresh rather than staying broken
  console.error(err);
  if (!restored) throw err;
  clearStore();
  Object.assign(state, { people: [], messages: [], current: null, theme: "modern", keep: false, lastPart: null, next: null, queue: [] });
  uid = 1; restored = false; sessionFrom = 0;
  setTheme("modern"); renderLog(); flush();
}
if (restored) toast("Welcome back. Your conversation was restored from this device");
else openPeople();
