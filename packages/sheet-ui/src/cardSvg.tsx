// The README card as SVG text. One renderer for the CLI, the web studio and, later, the published image
// (docs/card-spec.md), so the same model gives the same file everywhere.
import { renderToStaticMarkup } from 'react-dom/server';
import type { SheetModel } from '@harness-craft/sheet';

import { ProfileCard } from './card';

const FONT_NOTICE = `<!-- Embedded fonts, SIL Open Font License 1.1 (https://openfontlicense.org):
NeoDunggeunmo, Copyright (c) 2021-2026, Eunbin Jeong (Dalgona.), Reserved Font Name NeoDunggeunmo.
Press Start 2P, Copyright 2012 The Press Start 2P Project Authors, Reserved Font Name "Press Start 2P". -->`;

/** Characters XML 1.0 does not allow even when escaped; one of them would make the whole image fail to load. */
const XML_INVALID = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

/** WOFF2 files as base64. An SVG inside `<img>` cannot load fonts from a URL. */
export interface CardFonts {
  pressStart: string;
  neodgm: string;
}

export interface CardSvgOptions {
  model: SheetModel;
  names: boolean;
  fonts: CardFonts;
  /** One complete frame without motion, for raster export. */
  still?: boolean;
}

const face = (family: string, base64: string): string =>
  `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${base64}) format('woff2')}`;

export function renderCardSvg({ model, names, fonts, still = false }: CardSvgOptions): string {
  const fontCss = `${face('Press Start 2P', fonts.pressStart)}\n${face('NeoDunggeunmo', fonts.neodgm)}`;
  const svg = renderToStaticMarkup(<ProfileCard model={model} names={names} fontCss={fontCss} still={still} />);
  return `${FONT_NOTICE}\n${svg.replace(XML_INVALID, '')}\n`;
}
