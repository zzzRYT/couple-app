// WCAG 2.2 contrast check for design/tokens.json (no dependencies).
// usage: node design/tools/contrast-check.mjs   -> prints failures and exits 1 if any.
// Covers the core text/control pairs for every combination of room (day|night) x app (light|dark) x (normal|highContrast).
// The full per-pair matrix (including system tab bar and asset checks) is recorded in design/contrast-report.md.
import { readFileSync } from 'node:fs';
import { resolveTokens } from '../../tools/tokens/resolve-tokens.mjs';
const tokens = resolveTokens(JSON.parse(readFileSync(new URL('../tokens.json', import.meta.url), 'utf8')));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = h => { const [r, g, b] = hex(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
let fails = 0, checked = 0;
const check = (id, fg, bg, min) => { const r = ratio(fg, bg); checked++; if (r < min) { fails++; console.log(`FAIL ${id}: ${fg} on ${bg} = ${r.toFixed(2)} < ${min}`); } };
const ctlOutline = tokens.color.roomOverlayControlOutline;
for (const room of ['day', 'night']) for (const app of ['light', 'dark']) for (const mode of ['normal', 'highContrast']) {
  const A = tokens.color.app[app][mode], R = tokens.color.room[room], tag = `${room}/${app}/${mode}`;
  for (const [n, f, b] of [['text/bg', A.text, A.bg], ['text2/bg', A.text2, A.bg], ['text/surface', A.text, A.surface], ['text2/surface', A.text2, A.surface], ['text/surface2', A.text, A.surface2], ['text2/surface2', A.text2, A.surface2], ['link/bg', A.primary, A.bg], ['onPrimary/primary', A.onPrimary, A.primary], ['onDanger/danger', A.onDanger, A.danger], ['danger/bg', A.danger, A.bg], ['success/successBg', A.success, A.successBg], ['warn/warnBg', A.warn, A.warnBg], ['info/infoBg', A.info, A.infoBg], ['onPrimary/together', A.onPrimary, A.together], ['together/surface', A.together, A.surface]]) check(`${tag} ${n}`, f, b, 4.5);
  for (const [n, f, b] of [['owner/me', A.onOwner, A.me], ['owner/partner', A.onOwner, A.partner], ['owner/together', A.onTogether, A.together]]) check(`${tag} ${n}`, f, b, 4.5);
  for (const [n, f, b] of [['line/bg', A.line, A.bg], ['line/surface', A.line, A.surface], ['border/bg', A.border, A.bg], ['focus/bg', A.focus, A.bg]]) check(`${tag} ${n}`, f, b, 3);
  // room-overlay control boundary: the room-following outline against the room surfaces
  const o = ctlOutline[room][mode === 'normal' ? 'normal' : 'highContrast'];
  for (const s of [R.wall, R.floor]) check(`${tag} toolbar outline/${s}`, o, s, 3);
  // system tab bar tints on the app-owned surface (iOS material approximated by the app surface)
  // mascot edge (brown outline or cream rim, whichever is clearer) on the app surfaces and the room surfaces
  const il = tokens.color.illustration, edge = s => ratio(il.outline, s) >= ratio(il.rim, s) ? il.outline : il.rim;
  for (const [n, s] of [['bg', A.bg], ['surface', A.surface], ['surface2', A.surface2], ['room wall', R.wall], ['room floor', R.floor]]) check(`${tag} mascot edge/${n}`, edge(s), s, 3);
  check(`${tag} tab selected tint`, A.primary, A.surface, 4.5); check(`${tag} tab unselected tint`, A.text2, A.surface, 4.5);
}
// mascot face marks on the lightest..darkest body tone
for (const t of tokens.color.mascot.sampledPalette.find(p => p.region === '몸통').harmonizedTones) check(`mascot face line on body ${t}`, tokens.color.mascot.sampledPalette.find(p => p.region === '얼굴 선').harmonizedTones[0], t, 4.5);
for (const w of tokens.color.widgetPresets) check(`widget ${w.id}`, w.text, w.fill, 4.5);
for (const room of ['day', 'night']) for (const s of [tokens.color.room[room].wall, tokens.color.room[room].floor]) {
  check(`illustration outline-or-rim/${room}`, ratio(tokens.color.illustration.outline, s) >= ratio(tokens.color.illustration.rim, s) ? tokens.color.illustration.outline : tokens.color.illustration.rim, s, 3);
  check(`widget outline-or-rim/${room}`, ratio(tokens.color.widgetOutline.ink, s) >= ratio(tokens.color.widgetOutline.rim, s) ? tokens.color.widgetOutline.ink : tokens.color.widgetOutline.rim, s, 3);
}
// home cover: white text on the dark scrim over the lightest photo, dark status text on the cream veil over the darkest photo
const mix = (over, a, under) => '#' + hex(over).map((v, i) => Math.round(v * a + hex(under)[i] * (1 - a)).toString(16).padStart(2, '0')).join('').toUpperCase();
const hc = tokens.color.homeCover;
check('home cover text on scrim over white photo', hc.text.color, mix(hc.scrim.color, hc.scrim.alpha, '#FFFFFF'), 4.5);
check('home cover text on scrim over gray photo', hc.text.color, mix(hc.scrim.color, hc.scrim.alpha, '#808080'), 4.5);
check('home cover status text on veil over black photo', '#000000', mix(hc.veil.color, hc.veil.alpha, '#000000'), 4.5);
for (const mode of ['light', 'dark']) {
  const A = tokens.color.app[mode].normal;
  check(`${mode} planet panel text`, A.text, A.surface, 4.5);
  check(`${mode} planet panel secondary text`, A.text2, A.surface, 4.5);
  if (mode === 'dark') for (const sky of [tokens.scene.planet.nightTop, tokens.scene.planet.nightBottom]) check(`dark planet panel boundary/${sky}`, A.border, sky, 3);
}
console.log(`${checked} pairs checked, ${fails} failures`);
process.exit(fails ? 1 : 0);
