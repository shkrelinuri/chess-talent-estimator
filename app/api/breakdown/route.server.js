import { getBreakdown } from '../../../lib/breakdown.js';
import { checkLicense, getAdminClient, getUser } from '../../../lib/unlock-server.js';

const fail = (error, status) => Response.json({ error }, { status });

export async function POST(request) {
  const admin = getAdminClient();
  if (!admin) return fail('The breakdown is not configured yet.', 503);

  const user = await getUser(admin, request);
  if (!user) return fail('Sign in again to see the breakdown.', 401);

  const { data, error } = await admin
    .from('unlocked_users')
    .select('unlocked, license_key')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) return fail('Could not check your access. Please try again.', 500);
  if (!data?.unlocked || !data.license_key) return fail('Unlock the breakdown first.', 403);

  // A key can be refunded after it was used. If Gumroad is down, paying users keep access.
  const license = await checkLicense(data.license_key);
  if (!license.unavailable && !license.valid) return fail('This license is no longer active.', 403);

  const payload = await request.json().catch(() => null);
  const breakdown = getBreakdown(payload?.answers);
  if (!breakdown) return fail('Finish all ten puzzles first.', 400);
  return Response.json({ breakdown });
}
