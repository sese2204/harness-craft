import type { NextConfig } from 'next';

/** `/harness-craft` on GitHub Pages, empty elsewhere. */
const basePath = process.env.BASE_PATH ?? '';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Plain files for GitHub Pages (.github/workflows/pages.yml): there is no server, so nothing can be uploaded to one.
  output: 'export',
  trailingSlash: true,
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Sheet components ship as TSX + CSS Modules source; from the CLI only its pure, import-free modules are used as source.
  transpilePackages: ['@harness-craft/sheet-ui', 'harness-craft'],
};

export default nextConfig;
