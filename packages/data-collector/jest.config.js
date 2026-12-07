/** @type {import('ts-jest').JestConfigWithTsJest} */
export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  // *.test.tsx are component tests; they opt into jsdom with a docblock.
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  // The built @eyra/feldspar cannot be resolved from jest (its exports map has
  // no "require" condition). Map the specifier onto a source re-export so tests
  // exercise the real feldspar code. See src/test_support/feldspar_test_shim.ts.
  moduleNameMapper: {
    '^@eyra/feldspar$': '<rootDir>/src/test_support/feldspar_test_shim.ts',
    // Vite turns an imported asset into its URL; under jest it is a stub string.
    '\\.svg$': '<rootDir>/src/test_support/file_stub.ts',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
      tsconfig: '<rootDir>/tsconfig.test.json',
    }],
  },
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
};
