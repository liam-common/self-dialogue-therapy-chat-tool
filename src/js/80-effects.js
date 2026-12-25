// ===== Inner Chat · effects: the falling code behind the Matrix style =====
// It is only decoration, so it is kept cheap: drawn at half size and stretched, ten frames a second, and it stops
// whenever the style changes, the tab is hidden or the window isn't in use, or the person prefers less motion.

const GLYPHS = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789";
const rain = (() => {
  const cv = $("#rain"), cx = cv.getContext("2d", { alpha: false });
  const SCALE = 2, CELL = 9, FPS = 8;
  let raf = 0, last = 0, drops = [], w = 0, h = 0;
  function size() {
    w = Math.ceil(innerWidth / SCALE); h = Math.ceil(innerHeight / SCALE);
    cv.width = w; cv.height = h;
    drops = Array.from({ length: Math.ceil(w / CELL) }, () => Math.random() * -40);
    cx.fillStyle = "#000"; cx.fillRect(0, 0, w, h);
    cx.font = `${CELL}px monospace`;
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 1000 / FPS) return;
    last = t;
    cx.fillStyle = "rgba(0,0,0,0.12)"; cx.fillRect(0, 0, w, h);
    for (let i = 0; i < drops.length; i++) {
      const y = drops[i];
      cx.fillStyle = Math.random() > 0.96 ? "#c8ffc8" : "#00c234";
      cx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], i * CELL, y * CELL);
      drops[i] = y * CELL > h && Math.random() > 0.975 ? 0 : y + 1;
    }
  }
  const start = () => { if (raf || reduced || document.hidden || !document.hasFocus()) return; size(); raf = requestAnimationFrame(frame); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  addEventListener("resize", () => { if (raf) size(); });
  const sync = () => { if (state.theme === "matrix") (document.hidden || !document.hasFocus() ? stop() : start()); };
  document.addEventListener("visibilitychange", sync);
  addEventListener("blur", sync); addEventListener("focus", sync);
  return { start, stop };
})();
const rainFor = (theme) => (theme === "matrix" ? rain.start() : rain.stop());
