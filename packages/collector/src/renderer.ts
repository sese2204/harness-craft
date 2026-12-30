// Loads dist/card-renderer.cjs, written by scripts/build-card-renderer.mjs from share/card.tsx.
import type { CardData } from './shareFormat.js';

export const CARD_RENDERER_URL = new URL('./card-renderer.cjs', import.meta.url);

export interface Renderer {
  renderCard: (data: CardData) => string;
  mcpIcon: (name: string) => string;
}

/** On demand: the bundle carries React and both fonts, which `scan` does not need. */
export async function loadRenderer(): Promise<Renderer> {
  return (await import(CARD_RENDERER_URL.href)) as Renderer;
}
