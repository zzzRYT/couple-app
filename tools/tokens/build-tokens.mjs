import { readFile, writeFile } from 'node:fs/promises';
import { resolveTokens } from './resolve-tokens.mjs';
const source = resolveTokens(JSON.parse(await readFile('design/tokens.json', 'utf8')));
await writeFile('apps/mobile/src/shared/theme/tokens.ts', `// Generated from design/tokens.json by tools/tokens/build-tokens.mjs.\nexport const tokens = ${JSON.stringify(source, null, 2)} as const;\n`);
