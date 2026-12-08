#!/usr/bin/env python3
"""Builds the "Localizing Features in Parameter Space" post for GitHub Pages.

    python3 blog-src/feature-localization/build.py

Writes three pages under docs/blog/feature-localization/. None of them starts with Jekyll front matter,
so Jekyll copies them untouched (the way it copies docs/tools/brush/) and does not run Liquid over their scripts:

    index.html          the post: post.md in personal_template.html, with Figure 1 (widget.html, widget.js) and
                        the Latin Modern / Newsreader / Plex Mono faces (folio-fonts.css)
    demo/index.html     Figure 2, the task demo the post embeds in an iframe: demo_source.html
    console/index.html  the live console that Figure 2's chat link opens: console_page.html + console_prefill.js

console/snapshot.json (the saved runs the console answers from) is data and is committed as it is, not built here.
Edit post.md, run this, commit the three pages. To re-check the open tasks' one-word verdicts, see verify_open_tasks.py.
"""
import html
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SLUG = os.path.basename(HERE)
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "docs", "blog", SLUG))
SITE = "Ethan Nguyen"


def read(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    print("wrote", os.path.relpath(path, os.path.join(HERE, "..", "..")), len(text.encode("utf-8")), "bytes")


def swap(s, old, new, count=None, what=""):
    """str.replace that stops the build when the source no longer looks the way this script expects."""
    n = s.count(old)
    if n == 0 or (count is not None and n != count):
        sys.exit("build: expected %s of %r (%s), found %d" % (count if count is not None else ">=1", old, what, n))
    return s.replace(old, new)


def plain(md):
    md = re.sub(r"\[\^[^\]]*\]", "", md)                 # footnote marks
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)     # [text](url) -> text
    md = re.sub(r"[$*_`\\]", "", md)
    return re.sub(r"\s+", " ", md).strip()


def blurb(post):
    """The first two sentences of the opening paragraph, for the description and link previews."""
    body = post.split("\n---\n", 1)[1]
    first = next(p for p in re.split(r"\n\s*\n", body) if p.strip() and not p.lstrip().startswith(("#", "```")))
    text = plain(first)
    sentences = re.split(r"(?<=[.!?])\s+", text)
    out = " ".join(sentences[:2])
    if len(out) > 300:
        out = out[:300].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return out


# ── the post ────────────────────────────────────────────────────────────────────────────────────────────────────
post = read("post.md")
title = re.search(r"^Title:\s*(.+)$", post, re.M).group(1).strip()
desc = (re.search(r"^Description:\s*(.+)$", post, re.M) or [None, blurb(post)])[1].strip()

page = read("personal_template.html")
for key, value in {
    "{{FONTS}}": read("folio-fonts.css"),
    "{{POST}}": post,
    "{{WIDGET_HTML}}": read("widget.html"),
    "{{WIDGET_JS}}": read("widget.js").strip(),
}.items():
    assert page.count(key) == 1, key
    assert "</script" not in value.lower() or key == "{{WIDGET_HTML}}", key
    page = page.replace(key, value)

# the fonts are the site's own (docs/assets/fonts); the test site served them from /fonts
page = swap(page, '"/fonts/', '"/assets/fonts/', what="font URLs")
# masthead, kicker and closing links point at this site now, not at e-10.net
page = swap(page, 'href="https://e-10.net/', 'href="/', 8, "links back to the site")
# Figure 2 is the page next door
page = swap(page, 'src="/demo?only=fig"', 'src="demo/?only=fig"', 1, "Figure 2 iframe")
# the post is built into the page; the test site's live-edit fetch is gone
page = swap(page,
            "/* The post as it stands on the test site (the copy edited in place on the test page), else the copy built in. */\n"
            "render($('post').textContent);\n"
            "fetch('/api/review', {cache:'no-store'}).then(r => r.ok ? r.json() : null)"
            ".then(d => { if (d && typeof d.md==='string' && d.md.trim()) render(d.md); }).catch(() => {});\n",
            "render($('post').textContent);   /* the post is built into this page (post.md) */\n", 1, "live-edit fetch")
page = swap(page, "<title>Ethan Nguyen | Writing</title>", "<title>%s | %s</title>" % (html.escape(title), SITE), 1, "title")
head = "\n".join([
    '<meta name="theme-color" content="#ffffff">',
    '<meta name="description" content="%s">' % html.escape(desc, quote=True),
    '<meta property="og:type" content="article">',
    '<meta property="og:title" content="%s">' % html.escape(title, quote=True),
    '<meta property="og:description" content="%s">' % html.escape(desc, quote=True),
    '<meta property="og:site_name" content="%s">' % SITE,
    '<meta name="twitter:card" content="summary">',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/assets/img/icon-180.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    '<link rel="alternate" type="application/atom+xml" title="%s — Writing" href="/feed.xml">' % SITE,
])
page = swap(page, '<meta name="theme-color" content="#ffffff">', head, 1, "head")
page = swap(page, '<main id="main" class="wrap"></main>',
            '<main id="main" class="wrap"><noscript><p>This post is drawn in the browser and needs JavaScript. '
            '<a href="/blog/">Back to the writing list</a>.</p></noscript></main>', 1, "noscript")
write(os.path.join(OUT, "index.html"), page)

# ── Figure 2 (the page the post embeds) ─────────────────────────────────────────────────────────────────────────
demo = read("demo_source.html")
embed = """<meta name="robots" content="noindex">
<style>
html.only body>.wrap:first-of-type,html.only .controls,html.only #faces,html.only footer,html.only .recexit,
html.only .block>.label,html.only .block>h2,html.only .block>.sub{display:none}
html.only body{background:transparent}
html.only .wrap{max-width:none;padding:0 2px}
html.only .block{margin:0;padding:0;border:0}
html.only-fig #chatsec,html.only-chat #figsec{display:none}
</style>
<script>(function(){var o=new URLSearchParams(location.search).get('only');if(o==='fig'||o==='chat'){document.documentElement.classList.add('only','only-'+o);
function post(){try{parent.postMessage({demoHeight:document.documentElement.scrollHeight,only:o},'*');}catch(e){}}
addEventListener('load',function(){post();new ResizeObserver(post).observe(document.body);});}})();</script>
</head>"""
demo = demo.replace("</head>", embed, 1)
# Figure 2's chat links are relative to demo/ (they open the console next door, console/)
assert demo.count("../console/?only=chat&theme=folio") == 2, "Figure 2 should link to ../console/ twice"
write(os.path.join(OUT, "demo", "index.html"), demo)

# ── the console ─────────────────────────────────────────────────────────────────────────────────────────────────
console = read("console_page.html")
console = swap(console, '"/fonts/', '"/assets/fonts/', what="font URLs")
# /console?...&prompt=TEXT puts TEXT in the chat's message box (it is not sent)
console = swap(console, "</body>", "<script>" + read("console_prefill.js") + "</script></body>", 1, "</body>")
# the sign-in dialog names Pivotal Research, and links its website, where it says who pays and why the email is kept
PIVOTAL = "el('a', {href: 'https://www.pivotal-research.org', target: '_blank', rel: 'noopener', text: 'Pivotal Research'})"
console = swap(console,
               "box.appendChild(el('p', {text: 'This demo runs on GPUs paid for by Pivotal. Sign in to keep going with ' + user + ' on the live model.'}));",
               "box.appendChild(el('p', {}, ['This demo runs on GPUs paid for by ', " + PIVOTAL
               + ", '. Sign in with Google to keep going with ' + user + ' on the live model. No password is asked for.']));",
               1, "sign-in dialog, who pays")
console = swap(console,
               "box.appendChild(el('p', {cls: 'ccg-small', text: 'We store your email to report usage to Pivotal; no marketing.'}));",
               "box.appendChild(el('p', {cls: 'ccg-small'}, ['We store your email to report usage to ', " + PIVOTAL
               + ", '; no marketing.']));", 1, "sign-in dialog, email note")
# signing in asks Auth0 for Google by name, so the popup opens Google's own page and never Auth0's, which also offers
# an email and a password. (An emailed code would be SIGNIN_WITH = "email", once the Auth0 application has that
# passwordless connection switched on; until then Auth0 answers "the connection is not enabled".)
SIGNIN_WITH, SIGNIN_LABEL = "google-oauth2", "Continue with Google"
console = swap(console, "await c.loginWithPopup({}, {popup: popup || undefined, timeoutInSeconds: 600});",
               "await c.loginWithPopup({authorizationParams: {connection: '%s'}}, {popup: popup || undefined, timeoutInSeconds: 600});"
               % SIGNIN_WITH, 1, "sign-in, which connection")
console = swap(console, "var go = el('button', {cls: 'ccg-go', type: 'button', text: 'Sign in'}); go.onclick = signIn;",
               "var go = el('button', {cls: 'ccg-go', type: 'button', text: '%s'}); go.onclick = signIn;" % SIGNIN_LABEL,
               1, "sign-in dialog, button")
console = swap(console, "go.textContent = S.busy ? 'Signing in…' : 'Sign in'; }",
               "go.textContent = S.busy ? 'Signing in…' : '%s'; }" % SIGNIN_LABEL, 1, "sign-in dialog, button while idle")
write(os.path.join(OUT, "console", "index.html"), console)
if not os.path.exists(os.path.join(OUT, "console", "snapshot.json")):
    sys.exit("build: console/snapshot.json is missing (it is committed data, not built)")

# ── checks on what was written ──────────────────────────────────────────────────────────────────────────────────
bad = {
    "the Modal test site": "blog-test-site", "an absolute /fonts path": '"/fonts/', "the live-edit route": "/api/review",
    "links to e-10.net": "https://e-10.net", "the private draft link": "editPost",
}
pages = {"index.html": page, "demo/index.html": demo, "console/index.html": console}
for name, text in pages.items():
    for what, needle in bad.items():
        if needle in text:
            sys.exit("build: %s still has %s (%r)" % (name, what, needle))
    if text.lstrip().startswith("---"):
        sys.exit("build: %s starts with '---' and Jekyll would treat it as front matter" % name)
if subprocess.run(["which", "node"], capture_output=True).returncode == 0:
    for name, text in pages.items():
        for i, m in enumerate(re.finditer(r"<script(?![^>]*\b(?:src|type=\"text/markdown\"))[^>]*>(.*?)</script>", text, re.S)):
            tmp = os.path.join(OUT, ".syntax-check.js")
            write_text = m.group(1)
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(write_text)
            r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
            os.remove(tmp)
            if r.returncode:
                sys.exit("build: %s script %d does not parse:\n%s" % (name, i, r.stderr[-600:]))
    print("scripts parse")
print("title:", title)
print("description:", desc)
