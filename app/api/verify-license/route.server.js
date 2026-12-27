import { checkLicense, getAdminClient, getUser } from '../../../lib/unlock-server.js';

const fail = (error, status) => Response.json({ error }, { status });

export async function GET() {
  const productPermalink = process.env.GUMROAD_PRODUCT_PERMALINK;
  if (!productPermalink) return fail('Checkout is not configured yet.', 503);
  return Response.json({ purchaseUrl: `https://gumroad.com/l/${encodeURIComponent(productPermalink)}` });
}

export async function POST(request) {
  const admin = getAdminClient();
  if (!admin || !(process.env.GUMROAD_PRODUCT_ID || process.env.GUMROAD_PRODUCT_PERMALINK)) {
    return fail('License verification is not configured yet.', 503);
  }

  const user = await getUser(admin, request);
  if (!user) return fail('Sign in again to unlock the breakdown.', 401);

  const payload = await request.json().catch(() => null);
  const licenseKey = typeof payload?.licenseKey === 'string' ? payload.licenseKey.trim() : '';
  if (!licenseKey || licenseKey.length > 200) return fail('Enter a valid license key.', 400);

  const license = await checkLicense(licenseKey);
  if (license.unavailable) return fail('Gumroad could not be reached. Please try again.', 502);
  if (!license.valid) return fail('That key could not be verified for this product.', 400);

  const { error } = await admin.from('unlocked_users').upsert({
    user_id: user.id,
    unlocked: true,
    license_key: license.licenseKey,
    unlocked_at: new Date().toISOString(),
  });
  // 23505: the unique index on license_key found this key on another account.
  if (error?.code === '23505') return fail('That key is already used by another account.', 409);
  if (error) return fail('Could not save your unlock. Please try again.', 500);
  return Response.json({ unlocked: true });
}
