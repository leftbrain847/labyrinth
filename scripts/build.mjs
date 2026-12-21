// Bundle the game into one self-contained page: dist/index.html (what the day snapshot and the living version freeze).
import { build } from 'esbuild'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
export async function buildPage() {
  const js = (await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'esm', write: false, legalComments: 'inline' })).outputFiles[0].text.replaceAll('</script', '<\\/script');
  return readFileSync(at('index.html'), 'utf8').replace(/<script type="importmap">.*?<\/script>/s, '').replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">${js}</script>`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { mkdirSync(at('dist'), { recursive: true }); const html = await buildPage(); writeFileSync(at('dist/index.html'), html); console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`); }
