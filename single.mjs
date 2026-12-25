// Builds the whole game into one HTML file, for sharing a preview: node single.mjs <output>
import { build } from 'vite';
import { writeFile } from 'node:fs/promises';

const { output } = await build({ logLevel: 'warn', build: { write: false, assetsInlineLimit: 1e9 } });
const text = (test) => output.filter((file) => test.test(file.fileName)).map((file) => file.code ?? file.source).join('\n');
const html = text(/\.html$/)
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${text(/\.css$/)}</style>`)
  .replace('</body>', () => `<script type="module">${text(/\.js$/).replaceAll('</script', '<\\/script')}</script>\n</body>`);
await writeFile(process.argv[2], html);
