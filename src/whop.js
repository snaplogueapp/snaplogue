// Whop license validation + webhook provisioning.
//
// Production flow (per Whop's SaaS docs):
//   1. Buyer pays on Whop -> receives a membership / license key for a tier product.
//   2. Buyer signs into Snaplogue with the SAME email used on Whop.
//   3. We call Whop's API (SDK equivalent: users.checkAccess) to confirm access
//      and map the product id -> tier.
//   4. Whop webhook `membership.activated` provisions the account the moment
//      payment lands; `membership.deactivated` (refund/chargeback/cancel) closes it.
//
// DEV BYPASS: with WHOP_DEV_BYPASS=1 (and no API key) the app never calls Whop;
// /dev-login assigns a tier directly so the whole product demos offline.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config, TIERS } from './config.js';
import * as db from './db.js';

export const devBypass = () => config.whopDevBypass || !config.whopApiKey;

export function tierForProduct(productId) {
  for (const [tier, pid] of Object.entries(config.whopProducts)) if (pid && pid === productId) return tier;
  return null;
}

// SDK-style access check. Returns { hasAccess, tier } — in bypass mode it
// trusts the tier already stored on the user record.
export async function checkAccess(user) {
  if (devBypass()) return { hasAccess: !!user.tier, tier: user.tier, source: 'dev-bypass' };
  try {
    // Whop API v2: list the user's memberships and match a tier product.
    const res = await fetch(`https://api.whop.com/api/v2/memberships?user_id=${encodeURIComponent(user.whop_user_id || '')}`, {
      headers: { Authorization: `Bearer ${config.whopApiKey}` },
    });
    if (!res.ok) return { hasAccess: !!user.tier, tier: user.tier, source: 'cache' };
    const data = await res.json();
    const memberships = data?.data || data?.memberships || [];
    for (const m of memberships) {
      const tier = tierForProduct(m.product_id || m.product?.id);
      if (tier && (m.status === 'active' || m.valid === true)) {
        if (user.tier !== tier) db.setUserTier(user.id, tier);
        return { hasAccess: true, tier, source: 'whop' };
      }
    }
    if (user.tier) db.setUserTier(user.id, null);
    return { hasAccess: false, tier: null, source: 'whop' };
  } catch {
    return { hasAccess: !!user.tier, tier: user.tier, source: 'cache' };
  }
}

// Validate a raw license key against Whop (used when a buyer pastes their key).
export async function validateLicenseKey(key, email) {
  if (devBypass()) return { valid: false, reason: 'dev-bypass: license keys are not checked locally' };
  try {
    const res = await fetch('https://api.whop.com/api/v2/memberships/validate_license', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.whopApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ license_key: key }),
    });
    if (!res.ok) return { valid: false, reason: `whop-${res.status}` };
    const m = await res.json();
    const tier = tierForProduct(m.product_id || m.product?.id);
    return tier ? { valid: true, tier, whopUserId: m.user_id || m.user?.id } : { valid: false, reason: 'unknown-product' };
  } catch (e) {
    return { valid: false, reason: 'network' };
  }
}

// ---- webhook ----
export function verifyWebhookSignature(rawBody, signatureHeader) {
  if (!config.whopWebhookSecret) return config.devMode; // local testing only
  if (!signatureHeader) return false;
  const expected = createHmac('sha256', config.whopWebhookSecret).update(rawBody).digest('hex');
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(String(signatureHeader).replace(/^sha256=/, '')));
  } catch { return false; }
}

// Handles membership.activated / membership.deactivated. Returns a summary.
export function handleWebhookEvent(event) {
  const type = event?.type || event?.action || '';
  const m = event?.data || event?.membership || event || {};
  const email = (m.user?.email || m.email || '').toLowerCase();
  const productId = m.product_id || m.product?.id || '';
  const tier = tierForProduct(productId);
  if (!email) return { handled: false, reason: 'no-email-in-payload' };
  if (type.includes('deactivat') || type.includes('cancel') || type.includes('refund')) {
    const u = db.getUserByEmail(email);
    if (u) db.setUserTier(u.id, null);
    return { handled: true, action: 'access-closed', email };
  }
  if (type.includes('activat') || type.includes('created') || type.includes('went_valid')) {
    db.upsertUser(email, { whop_user_id: m.user_id || m.user?.id || null, license_key: m.license_key || null, tier: tier || undefined });
    return { handled: true, action: 'provisioned', email, tier };
  }
  return { handled: false, reason: `unhandled-type:${type}` };
}

export { TIERS };
