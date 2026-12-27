const isDemo = process.env.NEXT_PUBLIC_DEMO === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // The demo is a static site, so files that need a server (*.server.js) are left out.
  pageExtensions: isDemo ? ['js', 'jsx'] : ['server.js', 'js', 'jsx'],
  output: isDemo ? 'export' : undefined,
};

export default nextConfig;
