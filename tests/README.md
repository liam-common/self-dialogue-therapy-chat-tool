# Tests

These drive the built `index.html` in a real browser with [Playwright](https://playwright.dev) (Chromium).

```bash
npm i playwright          # once
npx playwright install chromium
mkdir -p /tmp/inner-chat-shots
python3 src/build.py      # rebuild index.html first
for t in tests/t*.js; do node $t; done
node tests/fuzz.js        # randomised stress test: the newest message must never be hidden (add LEGACY=1 to test the fallback)
node tests/perf.js        # idle CPU, cost per message, per keystroke, per style
```

Each `tNN.*.js` prints a `N passed, M failed` line. `fuzz.js` takes optional arguments: file, seeds, steps.
Set `APP=file:///path/to/index.html` to test a different build.
