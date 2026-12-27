const isDemo = process.env.NEXT_PUBLIC_DEMO === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Always set, so the build can drop demo-only code from the normal version.
  env: { NEXT_PUBLIC_DEMO: String(isDemo) },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // The demo is a static site, so files that need a server (*.server.js) are left out.
  pageExtensions: isDemo ? ['js', 'jsx'] : ['server.js', 'js', 'jsx'],
  output: isDemo ? 'export' : undefined,
};

export default nextConfig;
