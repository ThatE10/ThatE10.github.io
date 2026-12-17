#!/usr/bin/env node
/* Draws the two link-preview images (1200 x 630) that chat apps show when the post or the console is shared.

     cd docs && bundle exec jekyll build -d /tmp/site && python3 -m http.server 4173 -d /tmp/site &
     node blog-src/feature-localization/make_previews.js http://localhost:4173

   Both drawings are taken from the built pages, so the images follow the figures:
     docs/blog/feature-localization/preview.png          Figure 1's regions (X and Y intersecting), from the post
     docs/blog/feature-localization/console/preview.png  the confused robot ("where did it go?"), from Figure 2
   build.py names these files in each page's og:image. Needs Playwright with Chromium. */
const path = require('path');
const { chromium } = require('playwright');

const base = (process.argv[2] || 'http://localhost:4173').replace(/\/$/, '');
const OUT = path.join(__dirname, '..', '..', 'docs', 'blog', 'feature-localization');
const POST = base + '/blog/feature-localization/';
const AUTHORS = 'Ethan Nguyen · Logan Riggs · Thomas Dooms · Philipp Kreer';

/* the site's faces, carried inside each card: a card has no origin of its own to load them from */
const face = async (family, weight, file) => {
  const r = await fetch(base + '/assets/fonts/' + file);
  if (!r.ok) throw new Error('font ' + file + ': ' + r.status);
  return '@font-face{font-family:"' + family + '";font-weight:' + weight + ';src:url(data:font/woff2;base64,'
    + Buffer.from(await r.arrayBuffer()).toString('base64') + ') format("woff2")}';
};
const css = faces => `${faces}
*{box-sizing:border-box}html,body{margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;-webkit-font-smoothing:antialiased}
.mono{font-family:"IBM Plex Mono",monospace;letter-spacing:.1em;text-transform:uppercase}`;

const postCard = (fonts, figure) => `<!doctype html><meta charset="utf-8"><style>${fonts}
body{background:#fff;color:#161A23}
img{position:absolute;left:55px;top:-44px;width:1090px}
.foot{position:absolute;left:60px;right:60px;bottom:38px;padding-top:22px;border-top:1.5px solid #263A9A}
h1{margin:0;font:400 47px/1.1 "Latin Modern",serif}
p{margin:12px 0 0;font-size:15px;color:#5A5F6B}
</style><img src="${figure}" alt=""><div class="foot"><h1>Localizing Features in Parameter Space</h1><p class="mono">${AUTHORS}</p></div>`;

const consoleCard = (fonts, robot) => `<!doctype html><meta charset="utf-8"><style>${fonts}
body{background:#FDFDFB repeating-linear-gradient(#FDFDFB 0,#FDFDFB 27px,#E4E6EF 27px,#E4E6EF 28px);color:#263A9A}
body::before{content:"";position:absolute;left:92px;top:0;bottom:0;width:1.5px;background:#F0A9A0}
.robot{position:absolute;left:128px;top:92px;width:500px}
.robot svg{display:block;width:100%;height:auto;overflow:visible}
.say{position:absolute;left:128px;width:500px;top:474px;margin:0;text-align:center;font-size:19px;color:#5A5F6B;text-transform:none;letter-spacing:.04em}
.text{position:absolute;left:700px;right:64px;top:150px}
.kick{margin:0 0 20px;font-size:17px;color:#D9412B}
h1{margin:0;font:500 52px/1.14 "Newsreader",serif;color:#1E2E7C}
.sub{margin:28px 0 0;font:400 17px/1.6 "IBM Plex Mono",monospace;color:#5A5F6B}
</style><div class="robot">${robot}</div><p class="say mono">where did it go?</p>
<div class="text"><p class="kick mono">Live demo</p><h1>Concept Erasure through Feature Localization</h1><p class="sub">Muse-Glimmer-30B, edited with sRSPD</p></div>`;

(async () => {
  const fonts = css((await Promise.all([
    face('Latin Modern', 400, 'LM-regular.woff2'), face('Newsreader', 500, 'newsreader-500.woff2'),
    face('IBM Plex Mono', 400, 'plex-mono-400.woff2'),
  ])).join('\n'));
  const browser = await chromium.launch();

  /* Figure 1 as the post draws it, without the draggable point, its two vectors and the "drag me" cue */
  const fig = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  await fig.goto(POST);
  await fig.waitForSelector('#srspd-figure-1 .sr1-stage svg .sr1-cue', { state: 'attached' });
  await fig.evaluate(() => document.fonts.ready);
  await fig.waitForTimeout(1500);
  await fig.addStyleTag({ content: '.sr1-olab,.sr1-m2,.sr1-oh,.sr1-pm,.sr1-xvec,.sr1-pulse,.sr1-ih,.sr1-xl,.sr1-cue{display:none!important}' });
  await fig.waitForTimeout(300);
  const stage = await (await fig.$('#srspd-figure-1 .sr1-stage')).screenshot();

  /* the robot in Figure 2's "Sticker" rendering, fourth expression */
  const demo = await browser.newPage();
  await demo.goto(POST + 'demo/');
  await demo.waitForFunction(() => typeof faceSVG === 'function');
  const robot = await demo.evaluate(() => faceSVG('sticker', 3, 'gal'));

  const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const [html, file] of [
    [postCard(fonts, 'data:image/png;base64,' + stage.toString('base64')), 'preview.png'],
    [consoleCard(fonts, robot), path.join('console', 'preview.png')],
  ]) {
    await card.setContent(html, { waitUntil: 'load' });
    await card.evaluate(() => document.fonts.ready);
    await card.waitForTimeout(200);
    await card.screenshot({ path: path.join(OUT, file) });
    console.log('wrote', path.join('docs', 'blog', 'feature-localization', file));
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
