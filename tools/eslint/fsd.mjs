// Feature-Sliced Design boundaries for apps/mobile/src (see docs/implementation-notes-app.md, "Code structure").
import path from 'node:path';

// Highest first. `app` is Expo Router's route folder; `_app` is the FSD app layer next to it.
const LAYERS = ['app', '_app', 'pages', 'features', 'entities', 'shared'];
const SLICED = new Set(['pages', 'features', 'entities']);
const rank = (layer) => (layer === '_app' ? 0 : LAYERS.indexOf(layer));

/** Where a file sits: its layer, its slice (sliced layers only) and the path inside the slice. Null outside src. */
export function locate(file) {
  const parts = file.split(path.sep).join('/').split('/');
  const at = parts.lastIndexOf('src');
  if (at < 0 || !LAYERS.includes(parts[at + 1])) return null;
  const layer = parts[at + 1];
  const slice = SLICED.has(layer) ? parts[at + 2] : undefined;
  return { layer, slice, inner: parts.slice(at + (slice ? 3 : 2)).join('/') };
}

/** The reason an import from `from` to `to` breaks the layer rules, or null when it is allowed. */
export function violation(from, to) {
  const a = locate(from), b = locate(to);
  if (!a || !b) return null;
  if (rank(b.layer) < rank(a.layer)) return `${a.layer}/ must not import the higher layer ${b.layer}/.`;
  if (b.layer === 'app') return 'Only Expo Router reads route files; import the page instead.';
  if (!b.slice) return null;
  const inner = b.inner.replace(/\.tsx?$/, '');
  if (a.layer === b.layer && a.slice === b.slice) return null;
  if (a.layer === b.layer) {
    if (a.layer === 'entities' && inner === `@x/${a.slice}`) return null;
    return a.layer === 'entities'
      ? `entities/${a.slice} may reach entities/${b.slice} only through entities/${b.slice}/@x/${a.slice}.ts.`
      : `${a.layer}/${a.slice} must not import another ${a.layer} slice (${b.slice}). Move the shared part down a layer, or compose both from the layer above.`;
  }
  if (inner !== '' && inner !== 'index') return `Import ${b.layer}/${b.slice} through its public API (${b.layer}/${b.slice}/index.ts), not ${b.inner}.`;
  return null;
}

const isTest = (file) => /(^|\/)(__tests__|test)\//.test(file.split(path.sep).join('/'));

const layers = {
  meta: { type: 'problem', schema: [], docs: { description: 'FSD layer order, slice isolation and public APIs' } },
  create(context) {
    const file = context.filename;
    if (isTest(file) || !locate(file)) return {};
    const check = (node) => {
      const spec = node?.value;
      if (typeof spec !== 'string' || !spec.startsWith('.')) return;
      const target = path.resolve(path.dirname(file), spec);
      if (isTest(target)) return context.report({ node, message: 'Production code must not import test helpers.' });
      const message = violation(file, target);
      if (message) context.report({ node, message });
    };
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      'CallExpression[callee.name="require"]': (node) => check(node.arguments[0]),
    };
  },
};

// A route file only re-exports a page, so screens live in pages/ where the layer rules apply. Layouts are routing config and stay.
const thinRoutes = {
  meta: { type: 'problem', schema: [], docs: { description: 'Expo Router route files only re-export a page' } },
  create(context) {
    const file = context.filename.split(path.sep).join('/');
    if (!/\/src\/app\//.test(file) || isTest(file) || /\/_layout\.tsx?$/.test(file)) return {};
    return {
      Program(program) {
        for (const node of program.body) {
          if ((node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source) continue;
          context.report({ node, message: 'A route file only re-exports its page: export { SomePage as default } from \'../pages/some-page\'.' });
        }
      },
    };
  },
};

export default { rules: { layers, 'thin-routes': thinRoutes } };
