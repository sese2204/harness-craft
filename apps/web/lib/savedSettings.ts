// Remembers the choices for the next visit, in this browser only. A name hidden once stays hidden when the file is updated.
import { DEFAULT_SETTINGS, type PublishSettings } from './publication.ts';

const KEY = 'harness-craft:settings';

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []);

/** `mcpNames` is not kept: showing them is a choice to make again for every file. */
export function parseSettings(text: string | null): PublishSettings {
  let raw: unknown = null;
  try {
    raw = JSON.parse(text ?? 'null');
  } catch {
    // Unreadable settings are the same as none; the page shows everything that will be public.
  }
  if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS;
  const { handle, hidden, featured, plan } = raw as Record<string, unknown>;
  return {
    handle: typeof handle === 'string' ? handle : DEFAULT_SETTINGS.handle,
    hidden: strings(hidden),
    featured: strings(featured),
    mcpNames: false,
    plan: plan !== false,
  };
}

export function formatSettings({ handle, hidden, featured, plan }: PublishSettings): string {
  return JSON.stringify({ handle, hidden, featured, plan });
}

/** Storage can be switched off in the browser; the studio then works without memory. */
export function loadSettings(): PublishSettings {
  try {
    return parseSettings(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function storeSettings(settings: PublishSettings): void {
  try {
    localStorage.setItem(KEY, formatSettings(settings));
  } catch {
    // See loadSettings.
  }
}
