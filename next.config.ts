import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
    // Lower peak memory while compiling (this dev PC has ~6 GB and the dev server kept running out).
    // Pages compile a little slower; remove this line on a machine with more memory.
    webpackMemoryOptimizations: true,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // camera and location: the inspector capture screen; microphone (and camera): voice and video calls in chat
          { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=(self)' },
        ],
      },
    ];
  },
};

export default nextConfig;
