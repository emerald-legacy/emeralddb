export default {
  files: ['src/**/*.contract.ts'],
  timeout: '60s',
  concurrency: 1,
  typescript: {
    rewritePaths: { 'src/': '.ava-build/src/' },
    compile: false,
  },
}
