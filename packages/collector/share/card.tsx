// Node entry of the README card (docs/card-spec.md). Bundled into dist/card-renderer.cjs by scripts/build-card-renderer.mjs.
import { DEFAULT_VISIBILITY, mcpIcon, toSheet } from '@harness-craft/sheet';
import { renderCardSvg } from '@harness-craft/sheet-ui/card';
import neodgm from '@harness-craft/sheet-ui/fonts/neodgm.woff2';
import pressStart from '@harness-craft/sheet-ui/fonts/PressStart2P-Regular.woff2';

import type { CardData } from '../src/shareFormat.js';

/** For the CLI's MCP aliases (src/mcpAlias.ts), which must keep each server's icon. */
export { mcpIcon };

export function renderCard({ handle, profile, names, featured }: CardData): string {
  // The CLI already dropped hidden items from the profile.
  const model = toSheet(profile, { ...DEFAULT_VISIBILITY, handle, featured });
  return renderCardSvg({ model, names, fonts: { pressStart, neodgm } });
}
