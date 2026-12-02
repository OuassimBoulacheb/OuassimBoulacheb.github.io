import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8').replace('<!--BUNDLE-->', () => `<script>${js}</script>`);
fs.mkdirSync('dist/fourriere', { recursive: true });
fs.writeFileSync('dist/fourriere/index.html', html);
console.log('OK', (html.length / 1024).toFixed(0) + ' Ko');
