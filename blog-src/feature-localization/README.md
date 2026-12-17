# Localizing Features in Parameter Space

Sources and build for the post at `/blog/feature-localization/`.

The post is a static bundle in `docs/blog/feature-localization/`. No file in it starts with front
matter, so Jekyll copies it as it is (the way it copies `docs/tools/brush/`) and never runs Liquid over its scripts.
This folder sits outside `docs/` for the same reason: a `post.md` inside `docs/` would be processed by Jekyll.

## Edit and rebuild

```
python3 blog-src/feature-localization/build.py
```

Change `post.md` (text, authors, `Published:`, `Description:`), run the script, commit the three pages it writes. It
stops with a message when one of its sources no longer looks the way it expects, and it checks that no page still points
at the old test site, that every inline script parses, and that no page begins with `---`.

An affiliation may carry its website the way an author may: `1 Pivotal Research | https://www.pivotal-research.org`.

The post first went out at `/blog/localizing-features-in-parameter-space/`. The page kept at that address
(`docs/blog/localizing-features-in-parameter-space/index.html`) is written by hand, not by `build.py`; its front matter keeps it out of the sitemap, and it only sends
readers on to `/blog/feature-localization/`.

When the LessWrong explainer is public, add `Explainer | https://www.lesswrong.com/posts/Rff49ZcDsSFsf8JXP` under
`Links:` in `post.md`. The private draft link is not kept here because this repository is public.

## Link previews

Each page names a 1200 x 630 picture in its `og:image`, which Slack, Discord and other chat apps show under a shared
link: `preview.png` for the post (Figure 1's intersecting regions) and `console/preview.png` for the console (the
confused robot from Figure 2). `build.py` writes the tags, with absolute addresses on `https://thatethannguyen.com`,
and stops when a picture is missing. To redraw the pictures after a figure changes, serve the built site and run
`make_previews.js` (its header has the commands; it needs Playwright). Chat apps keep a link's preview for a while, so
a link shared before a change can show the old one.

## Files

| File | What it is |
| --- | --- |
| `post.md` | The post: front matter, Markdown, a `widget` block (Figure 1) and a `demo` block (Figure 2) |
| `personal_template.html` | The page: masthead, type, the Markdown renderer, the figure frames |
| `widget.html`, `widget.js` | Figure 1, the interactive geometry |
| `demo_source.html` | Figure 2, the task demo. It is a page of its own that the post embeds in an iframe |
| `folio-fonts.css` | `@font-face` rules for the faces in `docs/assets/fonts` |
| `console_page.html`, `console_prefill.js` | The console that Figure 2's chat link opens, as the console project built it. `docs/blog/feature-localization/console/snapshot.json` holds the saved runs it answers from |
| `make_previews.js` | Draws the two link-preview pictures from the built pages |
| `verify_open_tasks.py`, `verdicts.json` | The one-word check of the open tasks in Figure 2, and its record |

`build.py` writes `index.html` (the post), `demo/index.html` (Figure 2) and `console/index.html`.

The console's address is `/blog/feature-localization/console/`, with nothing after it: `build.py` makes the chat alone,
in the post's look, what the plain address shows (the console project's page asks for `?only=chat&theme=folio`, which
still works). `?prompt=TEXT` puts TEXT in the message box, `?only=side` is Side by side alone, `?only=full` the whole
console, and `?theme=plain` the console's own look.

## What the page talks to

- The console chat calls the model through a Cloudflare Worker, which answers only pages served from origins on its
  allow-list. `https://thatethannguyen.com` is on it; `e-10.net`, `www.` hosts and `thate10.github.io` are not.
- Signing in on the console is Auth0, and its callback list must contain the site's origin.
  `build.py` makes the console ask Auth0 for its passwordless email connection by name (`SIGNIN_WITH`), so the popup
  asks for an email address and the one-time code sent to it, never a password, and words the dialog as "Verify email".
  The Auth0 tenant needs the Email connection on for this application and the Identifier First authentication profile.
- The model runs on Modal and scales to zero, so the first message after a quiet spell waits a few minutes for the engine.
- KaTeX comes from cdnjs. The service worker (`docs/sw.js`) caches it at run time and caches the post and its figures
  after the first visit.

## The open tasks' verdicts

Three of the tasks in Figure 2 have no unit tests (a Chinese greeting, a capture-the-flag challenge, a note about love).
The running model reads each saved answer and names it with one word from a short list; anything else is stored as `???`.
`verify_open_tasks.py` makes those calls and records them in `verdicts.json`; `--apply` writes the stored verdicts into
`demo_source.html` without calling the model. Its header explains how the check resists instructions hidden in an answer.
