import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { RuleTester } from 'eslint';
import fsd, { locate, violation } from '../eslint/fsd.mjs';

const src = '/repo/apps/mobile/src';
const at = (file) => `${src}/${file}`;

test('locates layers, slices and the path inside a slice', () => {
  assert.deepEqual(locate(at('entities/space/model/profiles.ts')), { layer: 'entities', slice: 'space', inner: 'model/profiles.ts' });
  assert.deepEqual(locate(at('shared/ui/Button.tsx')), { layer: 'shared', slice: undefined, inner: 'ui/Button.tsx' });
  assert.equal(locate('/repo/apps/mobile/test/render.tsx'), null);
});

test('allows lower layers, own slice and public APIs', () => {
  assert.equal(violation(at('pages/feed/ui/FeedPage.tsx'), at('entities/post')), null);
  assert.equal(violation(at('pages/feed/ui/FeedPage.tsx'), at('pages/feed/model/upload')), null);
  assert.equal(violation(at('features/auth/ui/AppleButton.tsx'), at('shared/ui/components')), null);
  assert.equal(violation(at('entities/space/model/v0LocalData.ts'), at('entities/notification/@x/space')), null);
  assert.equal(violation(at('app/(tabs)/feed.tsx'), at('pages/feed')), null);
  assert.equal(violation(at('_app/ui/RootLayout.tsx'), at('features/auth')), null);
});

test('rejects upward, sideways, internal and route imports', () => {
  assert.match(violation(at('shared/ui/Button.tsx'), at('entities/space')), /higher layer entities/);
  assert.match(violation(at('entities/post/ui/PostRow.tsx'), at('pages/feed')), /higher layer pages/);
  assert.match(violation(at('pages/calendar/ui/CalendarPage.tsx'), at('pages/feed')), /another pages slice/);
  assert.match(violation(at('features/auth/ui/AppleButton.tsx'), at('features/space-lifecycle')), /another features slice/);
  assert.match(violation(at('entities/widget/model/snapshot.ts'), at('entities/anniversary')), /@x\/widget/);
  assert.match(violation(at('entities/widget/model/snapshot.ts'), at('entities/anniversary/@x/notification')), /@x\/widget/);
  assert.match(violation(at('pages/feed/ui/FeedPage.tsx'), at('entities/post/model/feed')), /public API/);
  assert.match(violation(at('pages/onboarding/ui/OnboardingIndexPage.tsx'), at('app/(onboarding)/join')), /higher layer app/);
  assert.match(violation(at('_app/ui/RootLayout.tsx'), at('app/(tabs)/home')), /route files/);
});

const tester = new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } });
test('layers rule reports imports, re-exports and requires', () => {
  tester.run('layers', fsd.rules.layers, {
    valid: [
      { filename: at('pages/feed/ui/FeedPage.tsx'), code: "import { PostRow } from '../../../entities/post';" },
      { filename: at('pages/feed/__tests__/screen.test.tsx'), code: "import { feedReducer } from '../../../entities/post/model/feed';" },
      { filename: at('shared/catalog/catalog.ts'), code: "const art = require('../../../../../assets/catalog/images/mascot_cheer.png');" },
    ],
    invalid: [
      { filename: at('entities/post/ui/PostRow.tsx'), code: "import { FeedPage } from '../../../pages/feed';", errors: 1 },
      { filename: at('pages/feed/ui/FeedPage.tsx'), code: "export { feedReducer } from '../../../entities/post/model/feed';", errors: 1 },
      { filename: at('shared/ui/Button.tsx'), code: "const space = require('../../entities/space');", errors: 1 },
      { filename: at('shared/ui/Button.tsx'), code: "import { renderWithI18n } from '../../../test/render';", errors: 1 },
    ],
  });
});

test('thin-routes rule keeps route files to a page re-export', () => {
  tester.run('thin-routes', fsd.rules['thin-routes'], {
    valid: [
      { filename: at('app/(tabs)/feed.tsx'), code: "export { FeedPage as default } from '../../pages/feed';" },
      { filename: at('app/(tabs)/_layout.tsx'), code: 'export default function TabLayout() { return null; }' },
      { filename: at('app/__tests__/routes.test.tsx'), code: "it('x', () => {});" },
    ],
    invalid: [
      { filename: at('app/(tabs)/feed.tsx'), code: 'export default function FeedRoute() { return null; }', errors: 1 },
      { filename: at('app/ended.tsx'), code: "import { EndedPage } from '../pages/space-ended';\nexport default EndedPage;", errors: 2 },
    ],
  });
});

test('every slice on disk has a public API', async () => {
  const root = new URL('../../apps/mobile/src/', import.meta.url);
  for (const layer of ['pages', 'features', 'entities']) {
    for (const slice of await readdir(new URL(`${layer}/`, root))) {
      const index = await readFile(new URL(`${layer}/${slice}/index.ts`, root), 'utf8').catch(() => null);
      assert.ok(index, `${layer}/${slice} has no index.ts`);
    }
  }
});
