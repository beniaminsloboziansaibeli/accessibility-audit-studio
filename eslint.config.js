import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'data/**',
      'clients/**',
      'coverage/**',
      'case-studies/*/site/**',
      'case-studies/*/shop/**',
      // Shopify's Dawn theme: third-party browser code, kept as Shopify ships it.
      'case-studies/dawn/theme/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // Plain scripts that run in the shops' browsers (theme / plugin fixes in the case studies).
    files: ['case-studies/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        window: 'readonly',
        document: 'readonly',
        HTMLSelectElement: 'readonly',
        MutationObserver: 'readonly',
        setTimeout: 'readonly',
      },
    },
  },
  prettier,
);
