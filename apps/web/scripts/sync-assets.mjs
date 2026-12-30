// Copies the files the studio fetches at run time into public/generated/ (git-ignored): both fonts for the SVG card,
// the share template for the HTML sheet and the landing page's sample card. They come from the workspace packages, so the web always matches the CLI.
import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const path = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const FILES = [
  ['../node_modules/@harness-craft/sheet-ui/fonts/neodgm.woff2', 'neodgm.woff2'],
  ['../node_modules/@harness-craft/sheet-ui/fonts/PressStart2P-Regular.woff2', 'press-start-2p.woff2'],
  ['../node_modules/harness-craft/dist/share-template.html', 'share-template.txt'],
  ['../../../docs/card-sample.svg', 'card-sample.svg'],
];

await mkdir(path('../public/generated'), { recursive: true });
for (const [from, to] of FILES) {
  try {
    await copyFile(path(from), path(`../public/generated/${to}`));
  } catch (error) {
    throw new Error(`${from} 을 복사하지 못했습니다. 먼저 \`pnpm --filter './packages/*' -r build\` 를 실행하세요.`, { cause: error });
  }
}
