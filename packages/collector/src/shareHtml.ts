// Loads dist/share-template.html; filling it is in shareFormat.ts, which the browser can load too (docs/share-spec.md).
import { readFile } from 'node:fs/promises';

import { SHARE_TEMPLATE_FILE } from './shareFormat.js';

export { escapeJsonForHtml, fillShareTemplate } from './shareFormat.js';

/** Next to the compiled CLI: dist/share-template.html, written by scripts/build-share-template.mjs. */
export const SHARE_TEMPLATE_URL = new URL(`./${SHARE_TEMPLATE_FILE}`, import.meta.url);

export async function loadShareTemplate(url: URL = SHARE_TEMPLATE_URL): Promise<string> {
  try {
    return await readFile(url, 'utf8');
  } catch (err) {
    throw new Error(`공유 템플릿을 읽지 못했습니다 (${url.pathname}). 패키지를 다시 빌드하세요.`, { cause: err });
  }
}
