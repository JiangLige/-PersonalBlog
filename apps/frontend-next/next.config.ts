import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Proxy API requests to the backend during development
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:8081/api/:path*',
      },
    ];
  },
  // Don't try to SSR pages that use browser APIs heavily
  // We'll use 'use client' directives at the page level instead
};

export default nextConfig;
