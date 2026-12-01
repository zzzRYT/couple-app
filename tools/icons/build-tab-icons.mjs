// Tab bar glyphs for the iOS system tab bar (ND04). Shapes are copied from the V0 boards' tab bar
// (design/canvas/project/V0-02-home.dc.html); the selected glyph uses the board's heavier 2.2 stroke.
// Rendered black on transparent and used as template images, so the tab bar tints them.
// Run: node tools/icons/build-tab-icons.mjs
import { mkdir } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { URL, fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = fileURLToPath(new URL('../../apps/mobile/assets/tabs/', import.meta.url));
const glyphs = {
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  // From the V0-13 board (design/canvas/project/V0-13-calendar.dc.html).
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  // Two stacked albums under a small heart, for the couple's memories; no board draws a feed tab yet.
  feed: '<rect x="3" y="15.5" width="18" height="4.5" rx="1.2"/><path d="M6.5 15.5v4.5"/><rect x="5" y="11" width="14.5" height="4.5" rx="1.2"/><path d="M16 11v4.5"/><path d="M12 9C9.6 7.5 8.6 6.4 8.6 5.2c0-1 .7-1.7 1.7-1.7.7 0 1.3.4 1.7 1.1.4-.7 1-1.1 1.7-1.1 1 0 1.7.7 1.7 1.7 0 1.2-1 2.3-3.4 3.8z"/>',
  settings: '<path d="M10.3 2.8h3.4l.5 2.2a7.4 7.4 0 0 1 1.7 1l2.1-.8 1.7 3-1.6 1.6a7.5 7.5 0 0 1 0 2l1.6 1.6-1.7 3-2.1-.8a7.4 7.4 0 0 1-1.7 1l-.5 2.2h-3.4l-.5-2.2a7.4 7.4 0 0 1-1.7-1l-2.1.8-1.7-3 1.6-1.6a7.5 7.5 0 0 1 0-2L4.3 8.2l1.7-3 2.1.8a7.4 7.4 0 0 1 1.7-1z"/><circle cx="12" cy="11" r="3"/>',
};
const variants = { '': 2, '-selected': 2.2 };
const POINTS = 25;

await mkdir(out, { recursive: true });
for (const [name, shape] of Object.entries(glyphs)) {
  for (const [suffix, stroke] of Object.entries(variants)) {
    for (const scale of [1, 2, 3]) {
      const px = POINTS * scale;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>`;
      await sharp(Buffer.from(svg)).png().toFile(`${out}${name}${suffix}${scale === 1 ? '' : `@${scale}x`}.png`);
    }
  }
}
