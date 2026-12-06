import { readFile, writeFile } from 'node:fs/promises';
import { resolveTokens } from './resolve-tokens.mjs';
const source = resolveTokens(JSON.parse(await readFile('design/tokens.json', 'utf8')));
const path = 'apps/mobile/src/shared/theme/tokens.ts';
const output = `// Generated from design/tokens.json by tools/tokens/build-tokens.mjs.\nexport const tokens = ${JSON.stringify(source, null, 2)} as const;\n`;
if (process.argv.includes('--check')) {
  if (await readFile(path, 'utf8') !== output) throw new Error('Generated tokens are stale; run node tools/tokens/build-tokens.mjs');
} else await writeFile(path, output);
