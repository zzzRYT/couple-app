#!/usr/bin/env node
// Composes the captioned App Store screenshots from simulator captures.
// Usage: node tools/app-store/screenshots.mjs [--locale ko|en] [--only 01-home]
// Reads docs/app-store/screenshots/captions.json and raw/<locale>/<id>.jpg, writes <locale>/<size>/<id>.png.
// Needs Google Chrome (headless screenshot, RGB PNG without alpha, which App Store Connect requires).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'docs/app-store/screenshots');
const tokens = JSON.parse(readFileSync(join(root, 'design/tokens.json'), 'utf8'));
const { screens } = JSON.parse(readFileSync(join(dir, 'captions.json'), 'utf8'));
const color = tokens.color.app.light.normal;
const palette = tokens.color.illustration.palette;
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// The 6.9" set is the one App Store Connect requires; 6.5" covers the older large slot.
export const SIZES = { '6.9': [1320, 2868], '6.5': [1284, 2778] };
const LOCALES = ['ko', 'en'];
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };

const font = (file) => pathToFileURL(join(root, 'apps/mobile/assets/fonts', file)).href;
const fill = [palette.peach, palette.butter, palette.sage ?? palette.peach, palette.sky ?? palette.butter];

/** One slide as a standalone HTML page, laid out in units of the canvas width so both sizes match. */
export function slideHtml({ headline, caption, shot, mascot, accent, locale, width, height }) {
  const u = width / 100;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><style>
@font-face { font-family: Gaegu; src: url(${font('Gaegu_700Bold.ttf')}); font-weight: 700; }
@font-face { font-family: Gowun; src: url(${font('GowunDodum_400Regular.ttf')}); }
* { margin: 0; box-sizing: border-box; }
html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: ${color.bg}; }
body { position: relative; font-family: Gowun, sans-serif; color: ${color.text}; word-break: ${locale === 'ko' ? 'keep-all' : 'normal'}; }
.text { position: absolute; left: ${7 * u}px; right: ${7 * u}px; top: ${9 * u}px; text-align: center; }
h1 { font-family: Gaegu, Gowun, sans-serif; font-weight: 700; font-size: ${8.4 * u}px; line-height: 1.1; }
p { margin-top: ${2.6 * u}px; font-size: ${4.4 * u}px; line-height: 1.4; color: ${color.text2}; }
.phone { position: absolute; left: ${12 * u}px; top: ${46 * u}px; width: ${76 * u}px; }
.phone .back { position: absolute; inset: 0; transform: translate(${2.2 * u}px, ${1.8 * u}px); border-radius: ${9 * u}px; background: ${accent}; border: ${0.7 * u}px solid ${tokens.color.illustration.outline}; }
.phone .frame { position: relative; border-radius: ${9 * u}px; border: ${0.7 * u}px solid ${tokens.color.illustration.outline}; overflow: hidden; background: ${color.surface}; }
.phone img { display: block; width: 100%; }
.mascot { position: absolute; right: ${4 * u}px; top: ${29.5 * u}px; width: ${16 * u}px; }
</style></head><body>
<div class="text"><h1>${headline}</h1><p>${caption}</p></div>
<div class="phone"><div class="back"></div><div class="frame"><img src="${pathToFileURL(shot).href}"></div></div>
<img class="mascot" src="${pathToFileURL(mascot).href}">
</body></html>`;
}

function render(html, out, [width, height]) {
  const tmp = mkdtempSync(join(tmpdir(), 'aroom-shot-'));
  try {
    const page = join(tmp, 'slide.html');
    writeFileSync(page, html);
    mkdirSync(dirname(out), { recursive: true });
    rmSync(out, { force: true });
    const run = spawnSync(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--virtual-time-budget=3000', `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${width},${height}`, `--screenshot=${out}`, pathToFileURL(page).href], { encoding: 'utf8', timeout: 20_000 });
    // Chrome can exit non-zero on a slow teardown after it has written the file, so the file is the result.
    if (!existsSync(out)) throw new Error(`Chrome wrote no ${out}: ${run.stderr}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const locales = arg('--locale') ? [arg('--locale')] : LOCALES;
  let made = 0;
  for (const locale of locales) for (const [index, screen] of screens.entries()) {
    if (arg('--only') && arg('--only') !== screen.id) continue;
    const shot = join(dir, 'raw', locale, `${screen.id}.jpg`);
    if (!existsSync(shot)) { console.warn(`skip ${locale}/${screen.id}: no ${shot}`); continue; }
    const mascot = join(root, 'design/mascot/harmonized', `${screen.mascot}@3x.png`);
    for (const [size, dims] of Object.entries(SIZES)) {
      const out = join(dir, locale, size, `${screen.id}.png`);
      render(slideHtml({ ...screen[locale], shot, mascot, accent: fill[index % fill.length], locale, width: dims[0], height: dims[1] }), out, dims);
      made++;
    }
  }
  console.log(`wrote ${made} screenshots under ${dir}`);
}
