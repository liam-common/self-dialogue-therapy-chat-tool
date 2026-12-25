#!/usr/bin/env python3
"""Assemble the single shareable file: python3 src/build.py  ->  index.html"""
import glob, os
here = os.path.dirname(os.path.abspath(__file__))
rd = lambda p: open(os.path.join(here, p), encoding="utf-8").read()
head = rd("head.html")
css = rd("style.css")
body = rd("body.html")
thumbs = rd("assets/thumbs.js")
parts = [open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(here, "js", "*.js")))]
js = "(() => {\n\"use strict\";\n" + "\n".join(parts) + "\n})();\n"
assert "/*@THUMBS@*/" in js
js = js.replace("/*@THUMBS@*/", thumbs)
out = head + "<style>\n" + css + "\n</style>\n" + body + "<script>\n" + js + "</script>\n</body>\n</html>\n"
open(os.path.join(here, "..", "index.html"), "w", encoding="utf-8").write(out)
print("built index.html: %.1f KB (css %.1f, js %.1f incl. thumbnails)" % (len(out.encode()) / 1024, len(css) / 1024, len(js) / 1024))
