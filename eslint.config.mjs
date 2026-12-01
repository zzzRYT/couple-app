import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactNative from 'eslint-plugin-react-native';
import fsd from './tools/eslint/fsd.mjs';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/.next/**', '**/.open-next/**', '**/.wrangler/**', '**/next-env.d.ts', 'design/**', 'specs/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['apps/mobile/src/**/*.{ts,tsx}'],
    plugins: { 'react-native': reactNative },
    rules: { 'react-native/no-unused-styles': 'error' },
  },
  {
    files: ['apps/mobile/src/{_app,pages,features,entities}/**/*.{ts,tsx}', 'apps/mobile/src/shared/ui/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: 'JSXText[value=/[A-Za-z가-힣ぁ-ゖァ-ヺ一-鿿]/]', message: 'Display text must come from t() keys (FR-019).' },
        { selector: 'JSXElement > JSXExpressionContainer > Literal[value=/[A-Za-z가-힣ぁ-ゖァ-ヺ一-鿿]/]', message: 'Display text must come from t() keys (FR-019).' },
        { selector: 'JSXElement > JSXExpressionContainer > TemplateLiteral > TemplateElement[value.raw=/[A-Za-z가-힣ぁ-ゖァ-ヺ一-鿿]/]', message: 'Display text must come from t() keys (FR-019).' },
        { selector: 'JSXAttribute[name.name=/^(accessibilityLabel|accessibilityHint|placeholder|title|label|text)$/] > Literal[value=/[A-Za-z가-힣ぁ-ゖァ-ヺ一-鿿]/]', message: 'Display text must come from t() keys (FR-019).' },
      ],
    },
  },
  {
    files: ['apps/mobile/src/**/*.{ts,tsx}'],
    plugins: { fsd },
    rules: { 'fsd/layers': 'error', 'fsd/thin-routes': 'error' },
  },
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: { module: 'readonly', require: 'readonly', __dirname: 'readonly', process: 'readonly' } } },
  { files: ['apps/mobile/src/shared/catalog/catalog.ts', 'apps/mobile/src/shared/catalog/catalogImages.ts', 'apps/mobile/src/_app/styles/fonts.ts', 'apps/mobile/src/shared/ui/CycleLoader.tsx', 'apps/mobile/src/_app/splash/BrandSplash.tsx', 'apps/mobile/src/shared/ui/Wordmark.tsx'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  { files: ['**/*.test.{ts,tsx}'], languageOptions: { globals: { it: 'readonly', expect: 'readonly', describe: 'readonly', __dirname: 'readonly' } } },
);
