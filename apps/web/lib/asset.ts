/** GitHub Pages serves the site under `/<repository>`; Next adds that prefix to links and scripts, not to plain file URLs. */
export const asset = (path: string): string => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
