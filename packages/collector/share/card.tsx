// Node entry of the README card (docs/card-spec.md). Bundled into dist/card-renderer.cjs by scripts/build-card-renderer.mjs.
import { DEFAULT_VISIBILITY, toSheet } from '@harness-craft/sheet';
import { renderCardSvg } from '@harness-craft/sheet-ui/card';
import neodgm from '@harness-craft/sheet-ui/fonts/neodgm.woff2';
import pressStart from '@harness-craft/sheet-ui/fonts/PressStart2P-Regular.woff2';

import type { CardData } from '../src/shareFormat.js';

export function renderCard({ handle, profile, names }: CardData): string {
  // The CLI already dropped hidden items from the profile.
  const model = toSheet(profile, { ...DEFAULT_VISIBILITY, handle });
  return renderCardSvg({ model, names, fonts: { pressStart, neodgm } });
}
