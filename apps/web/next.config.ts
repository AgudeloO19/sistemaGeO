import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: '4mb' },
  },
  transpilePackages: [
    '@geo/shared',
    '@geo/crawler',
    '@geo/geo-audit',
    '@geo/llm',
    '@geo/bmad',
    '@geo/recommendations',
  ],
};

export default nextConfig;
