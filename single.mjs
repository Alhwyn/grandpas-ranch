// Builds the whole game into one HTML file, for sharing a preview: node single.mjs <output>
import { build } from 'vite';
import { writeFile, copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { squeeze } from './src/squeeze.js';

const { output } = await build({ logLevel: 'warn', build: { write: false, assetsInlineLimit: 1e9 } });
const text = (test) => output.filter((file) => test.test(file.fileName)).map((file) => file.code ?? file.source).join('\n');
// The models pack to about a third of their size; src/art.js opens them again.
const pack = (code) => code.replace(/(data:application\/octet-stream;base64,)([A-Za-z0-9+/=]+)/g, (_, head, body) => head + gzipSync(squeeze(new Uint8Array(Buffer.from(body, 'base64'))), { level: 9 }).toString('base64'));
const html = text(/\.html$/)
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${text(/\.css$/)}</style>`)
  .replace('</body>', () => `<script type="module">${pack(text(/\.js$/)).replaceAll('</script', '<\\/script')}</script>\n</body>`);
await writeFile(process.argv[2], html);
// The opening video stays a file of its own, beside the page. Without it the game opens with the book.
await copyFile('public/intro.mp4', join(dirname(process.argv[2]), 'intro.mp4'));
