import esbuild from 'esbuild';

const isProduction = process.argv.includes('production');

const context = await esbuild.context({
  entryPoints: ['main.ts'],
  bundle: true,
  outfile: 'main.js',
  platform: 'browser',
  format: 'cjs',
  sourcemap: isProduction ? false : 'inline',
  minify: isProduction,
  inject: ['polyfills/uint8-array-base64.js', 'polyfills/buffer.js'],
  external: ['obsidian'],
  logLevel: 'info',
  treeShaking: true
});

if (isProduction) {
  await context.rebuild();
  await context.dispose();
} else {
  await context.watch();
  console.log('Watching for changes...');
}
