import typescript from '@typescript-eslint/eslint-plugin'
import typescriptParser from '@typescript-eslint/parser'
import security from 'eslint-plugin-security'
import prettier from 'eslint-plugin-prettier/recommended'

// They catch `any` from untyped APIs (JSON.parse, require, library callbacks)
const typeAwareRules = {
  '@typescript-eslint/no-unsafe-assignment': 'error',
  '@typescript-eslint/no-unsafe-member-access': 'error',
  '@typescript-eslint/no-unsafe-call': 'error',
  '@typescript-eslint/no-unsafe-return': 'error',
  '@typescript-eslint/no-unsafe-argument': 'error',
  // navigate only returns a Promise with React Router's data APIs, which the app doesn't use
  '@typescript-eslint/no-floating-promises': [
    'error',
    {
      allowForKnownSafeCalls: [
        { from: 'package', package: 'react-router', name: 'NavigateFunction' },
      ],
    },
  ],
}

const sharedRules = {
  ...typescript.configs.recommended.rules,
  ...security.configs.recommended.rules,
  'no-useless-constructor': 'off',
  'no-use-before-define': 'off',
  '@typescript-eslint/explicit-function-return-type': 'off',
  '@typescript-eslint/no-use-before-define': ['error'],
  camelcase: 'off',
  '@typescript-eslint/no-explicit-any': 'error',
  'no-restricted-syntax': [
    'error',
    {
      selector:
        "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']",
      message: 'Do not use `as unknown as`; fix the type instead.',
    },
  ],
  '@typescript-eslint/no-require-imports': 'off',
  '@typescript-eslint/no-unused-vars': [
    'error',
    { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
  ],
  'security/detect-object-injection': 'off',
  'security/detect-non-literal-regexp': 'off',
}

const queryThroughDb = {
  regex: '(^\\./|/private/)pg$',
  message: 'Query through db() from ./transaction, so queries join inTransaction.',
}

export default [
  {
    ignores: [
      'dist/**',
      '.ava-build/**',
      '.scripts-build/**',
      'public/**',
      'node_modules/**',
      'client/build/**',
      'client/public/**',
      'migrations/**',
    ],
  },
  {
    files: ['src/**/*.ts', 'client/src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: typescriptParser,
      parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
    },
    plugins: { '@typescript-eslint': typescript, security },
    rules: sharedRules,
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parserOptions: { project: './tsconfig.test.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: typeAwareRules,
  },
  {
    files: ['src/**/*.ts'],
    ignores: [
      'src/gateways/storage/private/transaction.ts',
      // Checks what other connections see, outside the transaction
      'src/gateways/storage/private/transaction.contract.ts',
      // Its own transaction, outside the server
      'src/scripts/importFromProd.ts',
    ],
    rules: {
      // The typescript-eslint version also checks `import x = require(...)`
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [queryThroughDb],
        },
      ],
    },
  },
  {
    // A rule's options in a later block replace the earlier ones, so queryThroughDb again
    files: ['src/**/*.ts'],
    ignores: [
      'src/gateways/storage/**',
      'src/**/*.test.ts',
      'src/**/*.contract.ts',
      'src/stubCardData.ts',
      'src/fakeTransactions.ts',
      'src/scripts/**',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            queryThroughDb,
            {
              regex: '/gateways/storage/private/',
              message: 'Import gateways from gateways/storage, its index.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['client/src/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: { project: './client/tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: typeAwareRules,
  },
  prettier,
  {
    // After prettier, which turns curly off; with "all" it doesn't conflict with Prettier
    files: ['src/**/*.ts', 'client/src/**/*.{ts,tsx}'],
    rules: { curly: ['error', 'all'] },
  },
]
