// Baut die Licht-Engine als eine einzige ES5-Datei (public/engine-es5.js) für einfach.html auf
// alten iPads (iOS 9): erst mit Vite zu einem IIFE-Bundle, dann mit Babel nach ES5, dann verkleinern.
// Bricht ab, wenn im Ergebnis noch neuere Syntax steckt.
import { build } from 'vite';
import { transformAsync } from '@babel/core';
import { minify } from 'terser';
import { parse } from 'acorn';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, 'node_modules/.cache/engine-es5');

await build({
  root,
  configFile: false,
  logLevel: 'warn',
  build: {
    outDir: tmp,
    emptyOutDir: true,
    minify: false,
    target: 'es2015',
    lib: { entry: path.join(root, 'src/engine/es5-entry.ts'), name: 'KLEngine', formats: ['iife'], fileName: () => 'engine.js' },
  },
});

const bundled = fs.readFileSync(path.join(tmp, 'engine.js'), 'utf8');
const es5 = await transformAsync(bundled, {
  babelrc: false,
  configFile: false,
  presets: [['@babel/preset-env', { targets: { ios: '9' }, modules: false, loose: true, forceAllTransforms: true }]],
});
const min = await minify(es5.code, { ecma: 5, compress: true, mangle: true, format: { comments: false } });
parse(min.code, { ecmaVersion: 5 }); // wirft, falls noch ES2015+-Syntax drin ist
const out = path.join(root, 'public/engine-es5.js');
fs.writeFileSync(out, `/* Kellerlicht-Engine für alte Browser (automatisch erzeugt) */\n${min.code}\n`);
console.log(`engine-es5.js: ${(min.code.length / 1024).toFixed(1)} KB, ES5 geprüft`);
