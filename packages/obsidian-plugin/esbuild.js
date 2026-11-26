const esbuild = require('esbuild');
esbuild.build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  outfile: 'dist/main.js',
  external: ['obsidian', 'electron', '@codemirror/view', '@codemirror/state', '@codemirror/language', '@lezer/common', '@lezer/highlight', '@lezer/lr'],
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  sourcemap: true,
  logLevel: 'info',
}).catch(() => process.exit(1));
