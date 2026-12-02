import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { resolveTokens } from './resolve-tokens.mjs';

test('owner picks drive semantic colors without changing high-contrast together', () => {
  const source = JSON.parse(readFileSync(new URL('../../design/tokens.json', import.meta.url), 'utf8'));
  source.brandPicks.together.light = '#123456';
  source.brandPicks.owners.me = '#ABCDEF';
  const resolved = resolveTokens(source);
  assert.equal(resolved.color.app.light.normal.together, '#123456');
  assert.equal(resolved.color.app.dark.highContrast.me, '#ABCDEF');
  assert.equal(resolved.color.app.light.highContrast.together, source.color.app.light.highContrast.together);
  assert.notEqual(source.color.app.light.normal.together, '#123456');
});
