// Node entry of the README card (docs/card-spec.md). Bundled into dist/card-renderer.cjs by scripts/build-card-renderer.mjs.
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_VISIBILITY, toSheet } from '@harness-craft/sheet';
import { ProfileCard } from '@harness-craft/sheet-ui/card';
import neodgm from '@harness-craft/sheet-ui/fonts/neodgm.woff2';
import pressStart from '@harness-craft/sheet-ui/fonts/PressStart2P-Regular.woff2';

import type { CardData } from '../src/shareFormat.js';

const FONT_NOTICE = `<!-- Embedded fonts, SIL Open Font License 1.1 (https://openfontlicense.org):
NeoDunggeunmo, Copyright (c) 2021-2026, Eunbin Jeong (Dalgona.), Reserved Font Name NeoDunggeunmo.
Press Start 2P, Copyright 2012 The Press Start 2P Project Authors, Reserved Font Name "Press Start 2P". -->`;

const face = (family: string, base64: string): string =>
  `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${base64}) format('woff2')}`;
const FONT_CSS = `${face('Press Start 2P', pressStart)}\n${face('NeoDunggeunmo', neodgm)}`;

/** Characters XML 1.0 does not allow even when escaped; one of them would make the whole image fail to load. */
const XML_INVALID = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

export function renderCard({ handle, profile, names }: CardData): string {
  // The CLI already dropped hidden items from the profile.
  const model = toSheet(profile, { ...DEFAULT_VISIBILITY, handle });
  const svg = renderToStaticMarkup(<ProfileCard model={model} names={names} fontCss={FONT_CSS} />);
  return `${FONT_NOTICE}\n${svg.replace(XML_INVALID, '')}\n`;
}
