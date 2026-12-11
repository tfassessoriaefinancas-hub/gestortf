import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['pg'],
  // Feirão GG Veículos: página pública estática em public/feirao.
  async rewrites() {
    return [{ source: '/feirao', destination: '/feirao/index.html' }];
  },
  async headers() {
    return [
      { source: '/feirao/sw.js', headers: [{ key: 'Service-Worker-Allowed', value: '/feirao' }, { key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/feirao/index.html', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};

export default nextConfig;
