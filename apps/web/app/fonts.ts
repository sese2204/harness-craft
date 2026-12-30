import localFont from 'next/font/local';

// Both from packages/sheet-ui/fonts, SIL OFL 1.1, with their licenses next to them. Local files keep the build offline.
export const pressStart = localFont({
  src: '../node_modules/@harness-craft/sheet-ui/fonts/PressStart2P-Regular.woff2',
  display: 'swap',
  variable: '--font-press-start',
});

export const neodgm = localFont({
  src: '../node_modules/@harness-craft/sheet-ui/fonts/neodgm.woff2',
  display: 'swap',
  variable: '--font-neodgm',
});
