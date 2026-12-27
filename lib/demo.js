// The public demo runs without accounts, payments or a server.
export const isDemo = process.env.NEXT_PUBLIC_DEMO === 'true';
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
