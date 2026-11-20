import antfu from '@antfu/eslint-config'

export default antfu({
  type: 'lib',
  ignores: [
    '**/coverage/**',
    '**/dist/**',
    // shadcn-vue 生成的第三方组件，原样保留（见 apps/docs/src/vendor/README.md）。
    'apps/docs/src/vendor/ui/**',
  ],
  react: false,
  typescript: true,
  vue: {
    a11y: true,
  },
}, {
  files: ['**/*.mjs'],
  rules: {
    // ESLint 10 scope references are not handled correctly by the TypeScript unused-variable rule in JS files.
    'unused-imports/no-unused-vars': 'off',
    'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
  },
})
