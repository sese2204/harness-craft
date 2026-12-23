// Bundles share/card.tsx (React server renderer + @harness-craft/sheet + the SVG card + both fonts) into
// dist/card-renderer.cjs, so the published package needs no React at runtime (docs/card-spec.md). CommonJS because
// react-dom/server requires Node built-ins.
import { stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const OUT = fileURLToPath(new URL('../dist/card-renderer.cjs', import.meta.url));

const result = await build({
  entryPoints: [fileURLToPath(new URL('../share/card.tsx', import.meta.url))],
  bundle: true,
  write: false,
  outfile: OUT,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  minify: true,
  jsx: 'automatic',
  legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' },
  // stage.tsx also serves the HTML sheet and imports its CSS Module; the card carries its own CSS, so that output is dropped.
  loader: { '.module.css': 'local-css', '.woff2': 'base64' },
  logLevel: 'warning',
});
const js = result.outputFiles.find((f) => f.path.endsWith('.cjs'));
if (!js) throw new Error('esbuild 결과에 card-renderer.cjs 가 없습니다.');
await writeFile(OUT, js.contents);
process.stderr.write(`카드 렌더러: ${OUT} (${((await stat(OUT)).size / 1024).toFixed(1)}KB)\n`);
