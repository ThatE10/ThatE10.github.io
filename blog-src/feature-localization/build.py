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
# Link previews (Slack, Discord and others) need absolute addresses; this is the host in docs/CNAME.
ORIGIN = "https://thatethannguyen.com"
URL = "%s/blog/%s/" % (ORIGIN, SLUG)


def preview(url, image, alt):
    """The tags a chat app reads to draw a large picture under a shared link. make_previews.js draws the pictures."""
    if not os.path.exists(os.path.join(OUT, image)):
        sys.exit("build: %s is missing; make_previews.js draws it" % image)
    src = URL + image
    return [
        '<meta property="og:url" content="%s">' % url,
        '<meta property="og:image" content="%s">' % src,
        '<meta property="og:image:type" content="image/png">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:alt" content="%s">' % html.escape(alt, quote=True),
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:image" content="%s">' % src,
    ]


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
] + preview(URL, "preview.png", "Figure 1 of the post: the target set X and the retained set Y intersect in activation "
                                 "space, and the weight W maps both to the output.") + [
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
assert demo.count("'../console/'") == 1 and demo.count('href="../console/"') == 1, "Figure 2 should link to ../console/ twice"
write(os.path.join(OUT, "demo", "index.html"), demo)

# ── the console ─────────────────────────────────────────────────────────────────────────────────────────────────
console = read("console_page.html")
console_title = "Live demo: Concept Erasure through Feature Localization"
console_desc = ("Chat with Meta's Muse-Glimmer-30B, edited with sRSPD: lower any of 20 knobs and see what the model "
                "can no longer do.")
console = swap(console, "<title>Live demo</title>", "\n".join([
    "<title>Live demo</title>",
    '<meta name="description" content="%s">' % html.escape(console_desc, quote=True),
    '<meta property="og:type" content="website">',
    '<meta property="og:title" content="%s">' % html.escape(console_title, quote=True),
    '<meta property="og:description" content="%s">' % html.escape(console_desc, quote=True),
    '<meta property="og:site_name" content="%s">' % SITE,
] + preview(URL + "console/", "console/preview.png",
            "A confused robot with question marks over its head, captioned: where did it go?")), 1, "console title")
console = swap(console, '"/fonts/', '"/assets/fonts/', what="font URLs")
# The console's plain address is the chat alone in the post's look: what ?only=chat&theme=folio asked for is what an
# address without those two gives. They still work when given: ?only=side is Side by side alone, any other value of
# `only` (?only=full) is the whole console, and any other `theme` (?theme=plain) is the console's own look.
console = swap(console, "theme = qs.get('theme') === 'folio' ? 'folio' : '';",
               "theme = (qs.get('theme') || 'folio') === 'folio' ? 'folio' : '';", 1, "console, default theme")
console = swap(console, "  var only = qs.get('only');\n", "  var only = qs.get('only') || 'chat';\n", 1, "console, default view")
console = swap(console, "a.href = '?only=chat' + (theme ? '&theme=' + theme : '');",
               "a.href = location.pathname + (theme ? '' : '?theme=plain');", 1, "console, Side by side's link to the chat")
# /console/?prompt=TEXT puts TEXT in the chat's message box (it is not sent)
console = swap(console, "</body>", "<script>" + read("console_prefill.js") + "</script></body>", 1, "</body>")
# the sign-in dialog names Pivotal Research, and links its website, where it says who pays and why the email is kept
PIVOTAL = "el('a', {href: 'https://www.pivotal-research.org', target: '_blank', rel: 'noopener', text: 'Pivotal Research'})"
console = swap(console,
               "box.appendChild(el('p', {text: 'This demo runs on GPUs paid for by Pivotal. Sign in to keep going with ' + user + ' on the live model.'}));",
               "box.appendChild(el('p', {}, ['This demo runs on GPUs paid for by ', " + PIVOTAL
               + ", '. Verify your email address to keep going with ' + user + ' on the live model: a one-time code is sent to it, and no password is asked for.']));",
               1, "sign-in dialog, who pays")
console = swap(console,
               "box.appendChild(el('p', {cls: 'ccg-small', text: 'We store your email to report usage to Pivotal; no marketing.'}));",
               "box.appendChild(el('p', {cls: 'ccg-small'}, ['We store your email to report usage to ', " + PIVOTAL
               + ", '; no marketing.']));", 1, "sign-in dialog, email note")
# "Sign in" is "Verify email": the console asks Auth0 for its passwordless email connection by name, so the popup asks
# for an email address, sends a one-time code to it and asks for that code. Auth0's page with a password, and its Google
# button, are never shown. (SIGNIN_WITH = "google-oauth2" would open Google's own page instead.) The Auth0 tenant needs
# the Email connection on for this application and the Identifier First authentication profile.
SIGNIN_WITH = "email"
console = swap(console, "await c.loginWithPopup({}, {popup: popup || undefined, timeoutInSeconds: 600});",
               "await c.loginWithPopup({authorizationParams: {connection: '%s'}}, {popup: popup || undefined, timeoutInSeconds: 600});"
               % SIGNIN_WITH, 1, "sign-in, which connection")
for old, new, what in [
    ("box.appendChild(el('h2', {id: 'ccg-h', text: 'Sign in to keep going'}));",
     "box.appendChild(el('h2', {id: 'ccg-h', text: 'Verify your email to keep going'}));", "heading"),
    ("var go = el('button', {cls: 'ccg-go', type: 'button', text: 'Sign in'}); go.onclick = signIn;",
     "var go = el('button', {cls: 'ccg-go', type: 'button', text: 'Verify email'}); go.onclick = signIn;", "button"),
    ("go.textContent = S.busy ? 'Signing in…' : 'Sign in'; }",
     "go.textContent = S.busy ? 'Waiting for the code…' : 'Verify email'; }", "button, idle and busy"),
    ("chipText = 'Sign in to keep going'; chipAct = ['Sign in', function(){ open(ph); }];",
     "chipText = 'Verify your email to keep going'; chipAct = ['Verify email', function(){ open(ph); }];", "chip"),
    ("box.appendChild(el('p', {cls: 'ccg-small', text: 'Saved runs need no sign-in.'}));",
     "box.appendChild(el('p', {cls: 'ccg-small', text: 'Saved runs need no verification.'}));", "saved runs"),
]:
    console = swap(console, old, new, 1, "sign-in dialog, " + what)
write(os.path.join(OUT, "console", "index.html"), console)
if not os.path.exists(os.path.join(OUT, "console", "snapshot.json")):
    sys.exit("build: console/snapshot.json is missing (it is committed data, not built)")

# ── checks on what was written ──────────────────────────────────────────────────────────────────────────────────
bad = {
    "the Modal test site": "blog-test-site", "an absolute /fonts path": '"/fonts/', "the live-edit route": "/api/review",
    "links to e-10.net": "https://e-10.net", "the private draft link": "editPost",
    "the chat's old address": "only=chat&theme=folio",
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
