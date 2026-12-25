import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  images: {
    // Local architectural SVG assets are already ~2KB; serve directly from CDN without optimizer overhead.
    unoptimized: true,
  },
};

export default nextConfig;
