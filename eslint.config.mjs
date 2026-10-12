// Accessibility lint for packages/feldspar. Feldspar tracks upstream
// eyra/feldspar and has no lint setup of its own (ADR-0002), so it is linted
// from here instead of adding a config inside the package (ADR-0045). data-collector
// keeps its own config (packages/data-collector/eslint.config*.js), which
// enables the same rules.
//
// Existing violations are recorded in eslint-suppressions.json: new ones fail
// the lint, and fixed ones must be pruned (`pnpm lint:prune`), so the list
// only shrinks.
import tsParser from '@typescript-eslint/parser'
import jsxA11y from 'eslint-plugin-jsx-a11y-x'

export default [
  {
    ...jsxA11y.configs.strict,
    files: ['packages/feldspar/src/**/*.tsx'],
    languageOptions: {
      ...jsxA11y.configs.strict.languageOptions,
      parser: tsParser,
    },
  },
]
