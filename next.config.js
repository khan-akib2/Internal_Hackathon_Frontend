/** @type {import('next').NextConfig} */
const backendUrl = process.env.BACKEND_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://api.hackathon.nexcorealliance.com'
    : 'http://localhost:5000');

const nextConfig = {
  images: { remotePatterns: [] },
  experimental: {
    proxyClientMaxBodySize: '45mb'
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
  },
  async rewrites() {
    return [
      { source: '/api/:path*',     destination: `${backendUrl}/api/:path*`     },
      { source: '/uploads/:path*', destination: `${backendUrl}/uploads/:path*` }
    ];
  }
};

module.exports = nextConfig;
