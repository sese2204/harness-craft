// Reads the profile that `npx harness-craft` puts after `#` in the address. Browsers do not send that part to a server.
import type { ParseResult } from '@harness-craft/sheet';
import { OPEN_HASH, validateShareName } from 'harness-craft/src/shareFormat.ts';

import { MAX_PROFILE_BYTES, parseProfileText } from './readProfile.ts';

export interface OpenedLink {
  result: ParseResult;
  name: string | null;
  featured: string[];
}

/** A small link can unpack to something huge, so reading stops at the limit for files. */
async function inflate(data: string): Promise<string> {
  const bytes = Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_PROFILE_BYTES) {
      await reader.cancel();
      throw new Error('too large');
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** null when the address carries no profile. */
export async function readOpenLink(hash: string): Promise<OpenedLink | null> {
  if (!hash.startsWith(OPEN_HASH)) return null;
  try {
    const raw: unknown = JSON.parse(await inflate(hash.slice(OPEN_HASH.length)));
    const { name, featured, profile } = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
    const checked = typeof name === 'string' ? validateShareName(name) : null;
    return {
      result: parseProfileText(JSON.stringify(profile ?? null)),
      name: checked?.ok ? checked.name : null,
      featured: Array.isArray(featured) ? featured.filter((f) => typeof f === 'string') : [],
    };
  } catch {
    return { result: { ok: false, errors: ['링크가 잘렸거나 손상되었습니다. 저장된 파일을 직접 열어 주세요.'] }, name: null, featured: [] };
  }
}
