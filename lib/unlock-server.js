import { createClient } from '@supabase/supabase-js';

// Server only. The secret key skips row-level security, so never import this in a page.
export function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) return null;
  return createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Who is asking comes from the signed-in session, never from the request body.
export async function getUser(admin, request) {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

// Returns { valid, licenseKey }, or { unavailable: true } when Gumroad cannot answer.
export async function checkLicense(licenseKey) {
  const body = new URLSearchParams({ license_key: licenseKey, increment_uses_count: 'false' });
  // Products created since January 2023 have to be checked by product ID.
  if (process.env.GUMROAD_PRODUCT_ID) body.set('product_id', process.env.GUMROAD_PRODUCT_ID);
  else body.set('product_permalink', process.env.GUMROAD_PRODUCT_PERMALINK);
  try {
    const response = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10000),
    });
    if (response.status >= 500 || response.status === 429) return { unavailable: true };
    const { success, purchase } = await response.json();
    const moneyReturned = purchase?.refunded || purchase?.chargebacked || (purchase?.disputed && !purchase?.dispute_won);
    if (!response.ok || !success || !purchase || moneyReturned) return { valid: false };
    return { valid: true, licenseKey: purchase.license_key || licenseKey };
  } catch {
    return { unavailable: true };
  }
}
