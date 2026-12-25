# Inner Chat — source

`python3 src/build.py` assembles everything into one shareable file, `../index.html`.

| File | What it holds |
|---|---|
| `head.html` | doctype, security policy (no network), tab icons |
| `style.css` | all styling: layout, components, then one block per style (Modern, Zen, Letters, MSN, AOL, SMS, IRC, Matrix) |
| `body.html` | the page markup and every dialog |
| `js/00-core.js` | helpers, state, saving, batching of screen updates |
| `js/10-render.js` | the chat log (scroll anchoring), speaker bar, people list, style switching |
| `js/20-profile.js` `21-finder.js` | part profiles; the "Identify a part" steps |
| `js/30-checkin.js` | check-ins (bar, chime, calendar file) |
| `js/40-reactions.js` `41-parts-view.js` | reactions; adding a part; one part's words |
| `js/42-edit.js` | the ⋯ menu on each message: change who said it, delete (with Undo) |
| `js/50-input.js` | commands, who speaks next, sending |
| `js/51-mentions.js` | the `@` pick-list (who can be tagged); tagged people reply next |
| `js/60-gallery.js` `65-people.js` | style gallery; the People window |
| `js/70-export.js` `75-misc.js` | export and parts files; buttons and small controls |
| `js/80-effects.js` `99-boot.js` | Matrix rain; start-up |
| `assets/` | style-gallery thumbnails, tab icons |

The chat area scrolls inside `#log` with a reversed column, so the browser itself keeps the newest message pinned to the
bottom. `10-render.js` falls back to pinning in JavaScript if an engine can't do that (and checks itself at runtime).
