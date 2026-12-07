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
// Whop signs with the Standard Webhooks scheme: the `webhook-signature`
// header carries "v1,<base64>", computed as HMAC-SHA256 over
// "{webhook-id}.{webhook-timestamp}.{raw body}", keyed by the webhook
// secret (the base64 part after the "ws_" prefix, decoded). Timestamps
// more than 5 minutes old are rejected. A legacy hex-HMAC check is kept
// as a fallback for older deliveries.
export function verifyWebhookSignature(rawBody, headers = {}) {
  if (!config.whopWebhookSecret) return config.devMode; // local testing only
  const secret = config.whopWebhookSecret;
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  const sigHeader = headers['webhook-signature'];
  if (id && timestamp && sigHeader) {
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
    let key;
    try { key = Buffer.from(String(secret).split('_').slice(1).join('_'), 'base64'); } catch { key = Buffer.alloc(0); }
    if (!key || key.length === 0) key = Buffer.from(String(secret));
    const signed = `${id}.${timestamp}.${Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody)}`;
    const expected = createHmac('sha256', key).update(signed).digest('base64');
    for (const part of String(sigHeader).split(/\s+/)) {
      const sig = part.startsWith('v1,') ? part.slice(3) : '';
      if (!sig) continue;
      try { if (timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return true; } catch { /* keep trying */ }
    }
    return false;
  }
  // Legacy fallback: hex HMAC of the body alone, whop-signature header.
  const legacy = headers['whop-signature'] || headers['x-whop-signature'];
  if (!legacy) return false;
  const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return timingSafeEqual(Buffer.from(expectedHex), Buffer.from(String(legacy).replace(/^sha256=/, '')));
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
