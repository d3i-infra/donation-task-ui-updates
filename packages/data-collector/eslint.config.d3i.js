// D3I fork lint policy, composed onto the upstream config by eslint.config.js
// (whose divergence from upstream eyra/feldspar is exactly two lines: the
// import of this module and its spread at the array tail). Flat config: these
// objects come after upstream's, and the last matching object wins.
import globals from 'globals'
import jsxA11y from 'eslint-plugin-jsx-a11y-x'

export default [
  {
    // Static accessibility checks on JSX (the maintained fork of
    // eslint-plugin-jsx-a11y; the original does not support ESLint 10).
    // Existing violations are recorded in eslint-suppressions.json: new ones
    // fail the lint, and fixed ones must be pruned (`pnpm lint:prune`), so the
    // list only shrinks.
    ...jsxA11y.configs.strict,
    files: ['src/**/*.tsx'],
  },
  {
    // Core no-unused-vars misfires on TypeScript type syntax: it flags the
    // required parameter names in function-type annotations. Documented remedy
    // is disabling the core rule in favor of the extension rule, which
    // upstream already enables ('warn'); the lint script's --max-warnings 0
    // gates warnings. typescript-eslint FAQ: "Why is a rule from ESLint core
    // not working correctly with TypeScript code?"
    files: ['**/*.{ts,tsx}'],
    rules: {
      'no-unused-vars': 'off',
    },
  },
  {
    // ADR-0035: per-row loops in the viz data pipeline must not construct
    // ICU machinery per call — hoist Intl formatters (see util.ts formatDate).
    files: ['src/components/consent_form_viz/visualization_plugin/visualizationDataFunctions/**/*.{ts,tsx}'],
    ignores: [
      'src/components/consent_form_viz/visualization_plugin/visualizationDataFunctions/util.ts',
      'src/components/consent_form_viz/visualization_plugin/visualizationDataFunctions/interpretTimestamp.ts',
      'src/components/consent_form_viz/visualization_plugin/visualizationDataFunctions/**/*.test.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/]",
          message: 'Constructs ICU machinery per call; hoist an Intl.DateTimeFormat instead (ADR-0035, see util.ts formatDate).',
        },
      ],
    },
  },
  {
    // ADR-0035: Intl formatter construction lives only in the two hoisted,
    // cached sites (util.ts, interpretTimestamp.ts) — anywhere else in the
    // consent-viz tree it is a per-render or per-row allocation.
    files: ['src/components/consent_form_viz/**/*.{ts,tsx}'],
    ignores: [
      'src/components/consent_form_viz/visualization_plugin/visualizationDataFunctions/util.ts',
      'src/components/consent_form_viz/visualization_plugin/visualizationDataFunctions/interpretTimestamp.ts',
      'src/components/consent_form_viz/**/*.test.{ts,tsx}',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.object.name='Intl']",
          message: 'Construct Intl formatters once in util.ts or interpretTimestamp.ts and reuse (ADR-0035).',
        },
      ],
    },
  },
  {
    // Jest globals for the fork's test suite (upstream data-collector has no
    // tests, so its config never needed these). src/test_support/ is
    // test-only code (jest-axe setup, jest module stubs).
    files: ['src/**/*.test.{ts,tsx}', 'src/test_support/**/*.ts'],
    languageOptions: {
      globals: globals.jest,
    },
  },
]
