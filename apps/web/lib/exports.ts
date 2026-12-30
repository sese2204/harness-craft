// Files the studio saves. All of them are made in the browser from a Publication; nothing is sent anywhere.
import { DEFAULT_VISIBILITY, toSheet } from '@harness-craft/sheet';
import { fillShareTemplate } from 'harness-craft/src/shareFormat.ts';

import { asset } from './asset.ts';
import type { Publication } from './publication.ts';

const CARD_W = 840;
const CARD_H = 400;
/** Pixel art stays sharp at whole multiples. */
const PNG_SCALE = 2;

async function fetchAsset(name: string): Promise<Response> {
  const res = await fetch(asset(`/generated/${name}`));
  if (!res.ok) throw new Error(`${name} 을 불러오지 못했습니다 (${res.status}).`);
  return res;
}

async function fetchBase64(name: string): Promise<string> {
  const bytes = new Uint8Array(await (await fetchAsset(name)).arrayBuffer());
  let binary = '';
  // In chunks: a whole font as arguments of one call would overflow the stack.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

type Renderer = (publication: Publication, still?: boolean) => string;
let renderer: Promise<Renderer> | null = null;

async function createRenderer(): Promise<Renderer> {
  const [{ renderCardSvg }, pressStart, neodgm] = await Promise.all([
    import('@harness-craft/sheet-ui/card'),
    fetchBase64('press-start-2p.woff2'),
    fetchBase64('neodgm.woff2'),
  ]);
  return ({ handle, mcpNames, featured, profile }, still) =>
    renderCardSvg({ model: toSheet(profile, { ...DEFAULT_VISIBILITY, handle, featured }), names: mcpNames, fonts: { pressStart, neodgm }, still });
}

/** Loads the fonts and React's string renderer once; a failed load is tried again on the next call. */
export function loadCardRenderer(): Promise<Renderer> {
  renderer ??= createRenderer().catch((error: unknown) => {
    renderer = null;
    throw error;
  });
  return renderer;
}

export async function cardSvg(publication: Publication): Promise<Blob> {
  return new Blob([(await loadCardRenderer())(publication)], { type: 'image/svg+xml' });
}

export async function cardPng(publication: Publication): Promise<Blob> {
  const svg = (await loadCardRenderer())(publication, true);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = CARD_W * PNG_SCALE;
    canvas.height = CARD_H * PNG_SCALE;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('이 브라우저에서는 PNG 를 만들 수 없습니다.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG 를 만들지 못했습니다.'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function sheetHtml({ handle, featured, profile }: Publication): Promise<Blob> {
  const template = await (await fetchAsset('share-template.txt')).text();
  return new Blob([fillShareTemplate(template, { handle, profile, featured })], { type: 'text/html' });
}

export function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Revoking in the same task cancels the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
