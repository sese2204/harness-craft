import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Sheet components ship as TSX + CSS Modules source; from the CLI only its pure, import-free modules are used as source.
  transpilePackages: ['@harness-craft/sheet-ui', 'harness-craft'],
};

export default nextConfig;
