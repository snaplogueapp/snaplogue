// Central config — everything comes from env so the same code runs locally
// and on Cloudflare (where vars come from the dashboard / wrangler secrets).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// tiny .env loader for local dev (no dependency)
const envFile = join(process.cwd(), '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

export const config = {
  port: Number(process.env.PORT || 8787),
  baseUrl: (process.env.BASE_URL || `http://localhost:${process.env.PORT || 8787}`).replace(/\/$/, ''),
  devMode: process.env.DEV_MODE === '1',
  whopDevBypass: process.env.WHOP_DEV_BYPASS === '1',
  devDefaultTier: process.env.DEV_DEFAULT_TIER || 'shop',
  whopApiKey: process.env.WHOP_API_KEY || '',
  whopWebhookSecret: process.env.WHOP_WEBHOOK_SECRET || '',
  whopProducts: {
    starter: process.env.WHOP_PRODUCT_STARTER || '',
    shop: process.env.WHOP_PRODUCT_SHOP || '',
    agency: process.env.WHOP_PRODUCT_AGENCY || '',
  },
  aiMode: process.env.AI_MODE || (process.env.GEMINI_API_KEY ? 'gemini' : 'mock'),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  // Default verified live 2026-12-07: Google's API rejects gemini-2.0-flash /
  // gemini-2.5-flash for new accounts ("no longer available to new users") and
  // directs new users to gemini-3.5-flash-lite. Override via GEMINI_MODEL.
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase(),
  // Demo-shop seeding door for the main agent (see DEPLOY.md "Seeding demo
  // shops on the live app"). Empty = the endpoint is fully disabled (404).
  demoSeedSecret: process.env.DEMO_SEED_SECRET || '',
  // Owner sign-in door (see server.js "/owner-login"). Empty = the route
  // doesn't exist (404). Signs in ONLY the ADMIN_EMAIL account, for when
  // magic-link email delivery is unavailable.
  ownerLoginSecret: process.env.OWNER_LOGIN_SECRET || '',
  // Transactional email — magic-link delivery. Two providers sit behind the
  // same src/mail.js interface; whichever is configured is used (Mailjet
  // first). NO provider configured = nothing is sent, and the sign-in page
  // says so honestly (dev mode shows the link on screen instead).
  // Mailjet: free plan, activated by verifying ONE sender address (a
  // confirmation click in that inbox) — no domain, no organisation address.
  mailjetApiKey: process.env.MAILJET_API_KEY || '',
  mailjetSecretKey: process.env.MAILJET_SECRET_KEY || '',
  mailjetApiUrl: process.env.MAILJET_API_URL || 'https://api.mailjet.com/v3.1/send',
  brevoApiKey: process.env.BREVO_API_KEY || '',
  mailFrom: process.env.MAIL_FROM || 'bhai.urdu.a1@gmail.com',
  dataDir: process.env.DATA_DIR || './data',
};

// ---- Tier definitions (from saas-research.md §5 — do not change casually) ----
export const TIERS = {
  starter: { name: 'Starter', price: 19, stores: 1, products: 50,    aiCredits: 30  },
  shop:    { name: 'Shop',    price: 39, stores: 1, products: 300,   aiCredits: 150 },
  agency:  { name: 'Agency',  price: 79, stores: 3, products: 10000, aiCredits: 500 },
};
export const tierOf = (key) => TIERS[key] || null;

// Where buyers actually pay — the live Whop product pages (verified live
// 2026-12-08: Starter $19, Shop $39, Agency $79, all InStock). Every "buy"
// button in the app points here; there is no other checkout.
// The one promise phrase — identical everywhere (Oren John rule).
export const PROMISE = 'Your WhatsApp shop, built by AI from your photos — pay once, never monthly.';
export const WHOP_BUY = {
  starter: 'https://whop.com/wedding-sheet-co/products/dukaan-ai-starter/',
  shop: 'https://whop.com/wedding-sheet-co/products/dukaan-ai-shop/',
  agency: 'https://whop.com/wedding-sheet-co/products/dukaan-ai-agency/',
};

// International-first ordering (GBP/EUR/USD lead); local rails stay available.
export const CURRENCIES = {
  GBP: '£', EUR: '€', USD: '$', AED: 'AED', SAR: 'SAR', PKR: 'Rs', INR: '₹', BDT: '৳', COP: '$',
};
export const money = (currency, n) => {
  const sym = CURRENCIES[currency] || currency + ' ';
  const v = Number(n || 0);
  return sym + ' ' + (Number.isInteger(v) ? v.toLocaleString('en-US') : v.toFixed(2));
};
