// Snaplogue — server. Zero-dependency Node http server.
// Structure mirrors a Cloudflare Worker (fetch-style routing, env config,
// D1-shaped data layer, R2-shaped storage) so the deploy port is mechanical:
// see DEPLOY.md.
import { createServer } from 'node:http';
import { parse } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, TIERS, CURRENCIES, money } from './config.js';
import * as db from './db.js';
import * as storage from './storage.js';
import * as whop from './whop.js';
import { draftProductCopy, aiMode } from './ai.js';
import { sendMagicLinkEmail } from './mail.js';
import { qrSvg } from './qr.js';
import { landingPage, loginPage, sentPage, mailDownPage, expiredPage, notFoundPage, noAccessPage, privacyPage, termsPage, esc } from './views.js';
import { dashboardPage, storeFormPage, productListPage, productFormPage, sharePage, adminPage, storefrontPage } from './app-views.js';

// ---------- helpers ----------
const send = (res, status, body, type = 'text/html; charset=utf-8', extra = {}) => {
  // Baseline browser protections on every HTML page (QA m2).
  const headers = type.startsWith('text/html')
    ? { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' }
    : {};
  res.writeHead(status, { 'Content-Type': type, ...headers, ...extra });
  res.end(body);
};
const redirect = (res, to) => { res.writeHead(302, { Location: to }); res.end(); };
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), 'application/json');

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > 12 * 1024 * 1024) reject(new Error('body-too-large')); else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function bodyJson(req) { try { return JSON.parse((await readBody(req)).toString('utf8') || '{}'); } catch { return {}; } }
async function bodyForm(req) {
  const raw = (await readBody(req)).toString('utf8');
  return Object.fromEntries(new URLSearchParams(raw));
}
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((s) => s.trim().split(/=(.*)/s).slice(0, 2)).filter((p) => p[0]));
const sessionCookie = (sid) => ({
  // Secure on real (https) deployments; left off for localhost dev/tests (QA m1).
  'Set-Cookie': `duk_session=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${/localhost|127\.0\.0\.1/.test(config.baseUrl) ? '' : '; Secure'}`,
});

// ---------- static brand/design assets (designer deliverable) ----------
const assetDir = join(dirname(fileURLToPath(import.meta.url)), 'assets');
const readAsset = (name, type) => { try { return { body: readFileSync(join(assetDir, name)), type }; } catch { return null; } };
const ASSETS = {
  '/assets/app.css': readAsset('app.css', 'text/css; charset=utf-8'),
  '/assets/storefront.css': readAsset('storefront.css', 'text/css; charset=utf-8'),
  '/brand/snaplogue-logo.png': readAsset('snaplogue-logo.png', 'image/png'),
};

// ---------- sign-in rate limiting (QA M6) ----------
// In-memory sliding window: at most 3 link requests per email and 30 per
// IP per hour. Sign-in email must never be an open relay.
const authHits = new Map();
function authRateLimited(email, ip) {
  const nowMs = Date.now();
  const prune = (key, limit) => {
    const arr = (authHits.get(key) || []).filter((t) => nowMs - t < 3600e3);
    if (arr.length >= limit) { authHits.set(key, arr); return true; }
    arr.push(nowMs); authHits.set(key, arr); return false;
  };
  return prune(`e:${email}`, 3) || prune(`i:${ip}`, 30);
}
// Entitlement resolution. The owner's own account (ADMIN_EMAIL) always has
// full access — the top (Agency) tier — whatever Whop says about it: the
// owner must never be locked out of his own product by a missing or lapsed
// Whop membership record. This is a read-time override on the resolved
// user only: nothing is written to the user record, no Whop membership is
// created or implied, and the match is the exact ADMIN_EMAIL address, so
// buyers' Whop gating (webhook provisioning, checkAccess, the no-plan
// lock below) is completely untouched.
const withEntitlement = (user) => (user && config.adminEmail && user.email === config.adminEmail && user.tier !== 'agency'
  ? { ...user, tier: 'agency' }
  : user);
const currentUser = (req) => withEntitlement(db.userForSession(cookies(req).duk_session));

// Seed the demo shop (pricing-page proof object, REA blueprint order 11).
db.ensureDemoStore();

const slugify = (name) => {
  let base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'shop';
  let slug = base, n = 2;
  while (db.getStoreBySlug(slug)) slug = `${base}-${n++}`;
  return slug;
};
const cleanPhone = (p) => String(p || '').replace(/[^0-9]/g, '');

// ---------- route handlers ----------
async function handle(req, res) {
  const { pathname } = parse(req.url, true);
  const query = Object.fromEntries(new URL(req.url, config.baseUrl).searchParams);
  const method = req.method;

  // ----- public -----
  if (pathname === '/' && method === 'GET') {
    const demoStore = db.getStoreBySlug('demo');
    const demoProducts = demoStore ? db.productsOfStore(demoStore.id, true) : [];
    return send(res, 200, landingPage(currentUser(req), demoStore, demoProducts));
  }

  if (pathname === '/privacy' && method === 'GET') return send(res, 200, privacyPage(currentUser(req)));
  if (pathname === '/terms' && method === 'GET') return send(res, 200, termsPage(currentUser(req)));

  if (ASSETS[pathname] && method === 'GET') {
    return send(res, 200, ASSETS[pathname].body, ASSETS[pathname].type, { 'Cache-Control': 'public, max-age=3600' });
  }

  if (pathname.startsWith('/uploads/') && method === 'GET') {
    const key = pathname.slice('/uploads/'.length);
    const buf = storage.readImage(key);
    if (!buf) return send(res, 404, 'not found', 'text/plain');
    return send(res, 200, buf, storage.mimeFor(key), { 'Cache-Control': 'public, max-age=86400' });
  }

  if (pathname.startsWith('/s/') && method === 'GET') {
    const store = db.getStoreBySlug(pathname.slice(3));
    if (!store) return send(res, 404, notFoundPage(currentUser(req)));
    // Demo shops end with a buy band (designer BUY-PATH): the /s/demo
    // showcase uses the "Want a shop like this one?" wording; seeded
    // prospect demos (owner email @demo.snaplogue) open with "We built
    // this demo for you, free." Real customer shops get no band — only
    // the one-line footer credit.
    const owner = db.getUserById(store.user_id);
    const demo = store.slug === 'demo' ? 'showcase'
      : (owner && owner.email.endsWith('@demo.snaplogue')) ? 'prospect' : false;
    return send(res, 200, storefrontPage(store, db.productsOfStore(store.id, true), { demo }));
  }

  if (pathname.startsWith('/qr/') && pathname.endsWith('.svg') && method === 'GET') {
    const store = db.getStoreBySlug(pathname.slice(4, -4));
    if (!store) return send(res, 404, 'not found', 'text/plain');
    try { return send(res, 200, qrSvg(`${config.baseUrl}/s/${store.slug}`), 'image/svg+xml'); }
    catch (e) { return send(res, 500, e.message, 'text/plain'); }
  }

  if (pathname === '/api/order-tap' && method === 'POST') {
    const b = await bodyJson(req);
    const store = db.getStoreBySlug(b.slug || '');
    if (!store || !Array.isArray(b.items) || !b.items.length) return json(res, 400, { error: 'bad-order' });
    // Validate every item against the shop's REAL products (QA M4): the
    // client sends product IDs only — titles and prices come from the
    // database, never from the request. A foreign or invented product ID
    // rejects the whole order. Ask-for-price products (price null) order
    // as "price on enquiry" and never enter the numeric total (QA M3).
    const lines = [`*New Order — ${store.name}*`, '--------------------------'];
    const logged = [];
    let total = 0; let hasPriced = false; let hasEnquiry = false;
    for (const raw of b.items.slice(0, 50)) {
      const p = raw && raw.id ? db.getProduct(String(raw.id)) : null;
      if (!p || p.store_id !== store.id || p.status !== 'published') return json(res, 400, { error: 'bad-order' });
      const qty = Math.min(99, Math.max(1, Number(raw.qty) || 1));
      logged.push({ title: p.title, qty, price: p.price });
      if (p.price == null) {
        hasEnquiry = true;
        lines.push(`${logged.length}. ${p.title} x${qty} — price on enquiry`);
      } else {
        hasPriced = true;
        total += qty * p.price;
        lines.push(`${logged.length}. ${p.title} x${qty} — ${money(store.currency, qty * p.price)}`);
      }
    }
    db.logOrderTap(store.id, logged, total, b.customerName || '');
    lines.push('--------------------------');
    if (hasPriced) lines.push(`*Total: ${money(store.currency, total)}*`);
    if (hasEnquiry) lines.push('Prices marked "on enquiry" — please confirm them with me here.');
    if (b.customerName) lines.push(`Name: ${String(b.customerName).slice(0, 120)}`);
    if (b.customerAddress) lines.push(`Address: ${String(b.customerAddress).slice(0, 300)}`);
    if (store.payment_instructions) lines.push('', `Payment: ${store.payment_instructions.split('\n')[0]}`);
    const url = `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
    return json(res, 200, { url });
  }

  // ----- Whop webhook -----
  if (pathname === '/webhooks/whop' && method === 'POST') {
    const raw = await readBody(req);
    if (!whop.verifyWebhookSignature(raw, req.headers)) {
      return json(res, 401, { error: 'bad-signature' });
    }
    let event; try { event = JSON.parse(raw.toString('utf8')); } catch { return json(res, 400, { error: 'bad-json' }); }
    return json(res, 200, whop.handleWebhookEvent(event));
  }

  // ----- admin demo seeding (secret-gated; see DEPLOY.md) -----
  // Lets the main agent create ready-made demo shops on the LIVE app (where
  // DEV_MODE=0 and WHOP_DEV_BYPASS=0, so /dev-login is closed). Security:
  //  - No DEMO_SEED_SECRET configured -> the route doesn't exist (404).
  //  - The secret is compared with timingSafeEqual; a wrong/missing secret
  //    gets the same flat 404 as any unknown path, so the door is invisible.
  //  - Accounts created here are flagged: their email must end in
  //    "@demo.snaplogue" — a domain nobody can receive mail at, so a seeded
  //    account can never be signed into via a magic link. No session is
  //    issued and normal auth is untouched.
  //  - Idempotent per email: re-seeding returns the existing shop.
  //    With "update": true in the body, the shop's products are replaced
  //    with the payload's instead (same secret, same guards).
  if (pathname === '/admin/seed-demo' && method === 'POST') {
    if (!config.demoSeedSecret) return send(res, 404, 'Not found', 'text/plain');
    const given = Buffer.from(String(req.headers['x-seed-secret'] || ''));
    const expected = Buffer.from(config.demoSeedSecret);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return send(res, 404, 'Not found', 'text/plain');
    }
    const b = await bodyJson(req);
    const email = String(b.email || '').trim().toLowerCase();
    if (!email.endsWith('@demo.snaplogue') || email.length < 16) {
      return json(res, 400, { error: 'Owner email must be a @demo.snaplogue address.' });
    }
    const tier = ['starter', 'shop', 'agency'].includes(b.tier) ? b.tier : 'shop';
    const name = String(b.name || '').trim().slice(0, 80);
    if (!name) return json(res, 400, { error: 'Please give your shop a name.' });
    const products = Array.isArray(b.products) ? b.products.slice(0, 50) : [];
    // Shared by fresh seeds and update mode: creates the payload's products
    // on a store, honouring the tier's product cap. Returns how many were made.
    const createProducts = (storeId) => {
      let created = 0;
      for (const p of products) {
        if (!p || !String(p.title || '').trim()) continue;
        if (db.countProducts(storeId) >= TIERS[tier].products) break;
        let images = [];
        if (p.image_base64 && typeof p.image_base64 === 'string' && p.image_base64.length < 4000000) {
          try { images = [storage.putImage(Buffer.from(p.image_base64, 'base64'), p.image_mime || 'image/jpeg')]; } catch { images = []; }
        }
        db.createProduct(storeId, {
          title: String(p.title).slice(0, 140),
          description: String(p.description || '').slice(0, 2000),
          category: String(p.category || '').slice(0, 80),
          price: p.price === '' || p.price == null ? null : Number(p.price),
          images, status: 'published', ai_generated: !!p.ai_generated,
        });
        created++;
      }
      return created;
    };
    const user = db.upsertUser(email, { tier });
    const existing = db.storesOfUser(user.id)[0];
    if (existing) {
      // Update mode: replace the shop's products in place. Without update,
      // the old idempotent behaviour is untouched.
      if (b.update === true) {
        for (const p of db.productsOfStore(existing.id)) db.deleteProduct(p.id);
        const created = createProducts(existing.id);
        return json(res, 200, { ok: true, updated: true, slug: existing.slug, url: `${config.baseUrl}/s/${existing.slug}`, products: created });
      }
      return json(res, 200, { ok: true, alreadySeeded: true, slug: existing.slug, url: `${config.baseUrl}/s/${existing.slug}`, products: db.countProducts(existing.id) });
    }
    if (db.storesOfUser(user.id).length >= TIERS[tier].stores) {
      return json(res, 409, { error: `Your ${TIERS[tier].name} plan includes ${TIERS[tier].stores} shop${TIERS[tier].stores > 1 ? 's' : ''}. This account already has ${TIERS[tier].stores}. To add another shop, upgrade your plan — upgrading costs only the difference, paid once.` });
    }
    const store = db.createStore(user.id, {
      slug: slugify(name), name,
      whatsapp: cleanPhone(b.whatsapp) || '447700900123', // Ofcom fiction range if none given
      currency: CURRENCIES[b.currency] ? b.currency : 'GBP',
      payment_instructions: String(b.payment_instructions || '').slice(0, 1000),
      delivery_note: String(b.delivery_note || '').slice(0, 300),
      color: /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#0e7a3d',
      logo_path: null,
    });
    const created = createProducts(store.id);
    return json(res, 200, { ok: true, slug: store.slug, url: `${config.baseUrl}/s/${store.slug}`, products: created });
  }

  // ----- auth -----
  if (pathname === '/login' && method === 'GET') return send(res, 200, loginPage({ devBypass: whop.devBypass() }));
  if (pathname === '/auth/request' && method === 'POST') {
    const form = await bodyForm(req);
    const email = String(form.email || '').trim().toLowerCase();
    if (!email.includes('@')) return send(res, 200, loginPage({ error: 'That email does not look right — please check it and try again.', devBypass: whop.devBypass() }));
    // Rate limit BEFORE any token or email work (QA M6), and no account
    // row is created here — accounts appear only after a link is verified.
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (authRateLimited(email, ip)) {
      return send(res, 200, loginPage({ error: 'You have asked for a few links in a row. Please wait a few minutes, then try once more — and use the newest link in your inbox, in this same browser.', devBypass: whop.devBypass() }));
    }
    const t = db.createMagicToken(email);
    const link = `${config.baseUrl}/auth/verify?token=${t}`;
    console.log(`[auth] magic link for ${email}: ${link}`);
    // Dev mode has no inbox to check: the link is shown on screen instead.
    if (config.devMode) return send(res, 200, loginPage({ devLink: link, devBypass: whop.devBypass() }));
    // Truthful sign-in (QA B1): the "check your inbox" screen renders ONLY
    // when an email really went out. Not configured or a failed send gets
    // the mail-down screen, which says plainly that nothing was sent.
    const out = await sendMagicLinkEmail(email, link);
    if (out.sent) return send(res, 200, sentPage(email));
    return send(res, 200, mailDownPage());
  }
  if (pathname === '/auth/verify' && method === 'GET') {
    const email = db.consumeMagicToken(query.token || '');
    if (!email) {
      // Distinct, truthful reason per token state (QA M5) — never one
      // generic "link doesn't work" for expired, used and replaced alike.
      const info = db.magicTokenState(query.token || '');
      return send(res, 200, expiredPage(info.state, info.email || ''));
    }
    let user = db.upsertUser(email);
    if (!user.tier) {
      const access = await whop.checkAccess(user);
      if (access.tier) user = db.getUserById(user.id);
    }
    const sid = db.createSession(user.id);
    res.writeHead(302, { Location: '/dashboard', ...sessionCookie(sid) });
    return res.end();
  }
  // ----- owner sign-in (secret-gated; ADMIN_EMAIL only) -----
  // The owner's escape hatch for when magic-link email delivery is down
  // (e.g. Brevo not configured, so sign-in emails never arrive): visiting
  // /owner-login/<secret> signs in ONLY the ADMIN_EMAIL account — there is
  // no email parameter and no way to reach any other account through it.
  // Security mirrors /admin/seed-demo:
  //  - No OWNER_LOGIN_SECRET (or no ADMIN_EMAIL) configured -> the route
  //    doesn't exist (404).
  //  - The secret is compared with timingSafeEqual; a wrong secret gets
  //    the same flat 404 as any unknown path, so the door is invisible.
  //  - The secret and the full owner-login URL are never logged.
  // On success it establishes exactly the session /auth/verify creates.
  if (pathname.startsWith('/owner-login/') && method === 'GET') {
    if (!config.ownerLoginSecret || !config.adminEmail) return send(res, 404, 'Not found', 'text/plain');
    let given;
    try { given = Buffer.from(decodeURIComponent(pathname.slice('/owner-login/'.length))); }
    catch { return send(res, 404, 'Not found', 'text/plain'); }
    const expected = Buffer.from(config.ownerLoginSecret);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return send(res, 404, 'Not found', 'text/plain');
    }
    let user = db.upsertUser(config.adminEmail);
    if (!user.tier) {
      const access = await whop.checkAccess(user);
      if (access.tier) user = db.getUserById(user.id);
    }
    const sid = db.createSession(user.id);
    res.writeHead(302, { Location: '/dashboard', ...sessionCookie(sid) });
    return res.end();
  }
  if (pathname === '/dev-login' && method === 'POST') {
    if (!whop.devBypass()) return send(res, 403, 'This route is switched off.', 'text/plain');
    const form = await bodyForm(req);
    const email = String(form.email || '').trim().toLowerCase();
    if (!email.includes('@')) return redirect(res, '/login');
    const tier = ['starter', 'shop', 'agency'].includes(form.tier) ? form.tier : (form.tier === '' ? null : config.devDefaultTier);
    const user = db.upsertUser(email, { tier });
    const sid = db.createSession(user.id);
    res.writeHead(302, { Location: '/dashboard', ...sessionCookie(sid) });
    return res.end();
  }
  if (pathname === '/auth/logout') {
    db.deleteSession(cookies(req).duk_session);
    res.writeHead(302, { Location: '/', 'Set-Cookie': 'duk_session=; Path=/; Max-Age=0' });
    return res.end();
  }

  // ----- everything below needs a signed-in user -----
  const user = currentUser(req);
  if (!user) return redirect(res, '/login');

  if (pathname === '/api/upload' && method === 'POST') {
    const b = await bodyJson(req);
    if (!b.data) return json(res, 400, { error: 'That photo did not come through. Please choose the photo again.' });
    const key = storage.putImage(Buffer.from(b.data, 'base64'), b.mime || 'image/jpeg');
    return json(res, 200, { key, url: storage.imageUrl(key) });
  }

  if (!user.tier) return send(res, 200, noAccessPage(user));

  if (pathname === '/dashboard' && method === 'GET') {
    const stores = db.storesOfUser(user.id);
    const tapsByStore = {};
    const countsByStore = {};
    for (const s of stores) { tapsByStore[s.id] = db.orderTapsOfStore(s.id, 8); countsByStore[s.id] = db.countProducts(s.id); }
    return send(res, 200, dashboardPage(user, stores, { used: db.aiUsedThisMonth(user.id) }, tapsByStore, countsByStore));
  }

  if (pathname === '/feedback' && method === 'POST') {
    const form = await bodyForm(req);
    if (form.message) db.addFeedback(user.id, user.email, String(form.message).slice(0, 2000));
    return redirect(res, '/dashboard');
  }

  if (pathname === '/admin' && method === 'GET') {
    if (user.email !== config.adminEmail) return send(res, 403, 'This page is for the Snaplogue team only.', 'text/plain');
    return send(res, 200, adminPage(user, db.allUsers(), db.allStores(), db.allFeedback()));
  }

  // ----- stores -----
  if (pathname === '/stores/new' && method === 'GET') {
    if (db.storesOfUser(user.id).length >= TIERS[user.tier].stores)
      return send(res, 200, storeFormPage(user, null, `Your ${TIERS[user.tier].name} plan includes ${TIERS[user.tier].stores} shop${TIERS[user.tier].stores > 1 ? 's' : ''}. This account already has ${TIERS[user.tier].stores}. To add another shop, upgrade your plan — upgrading costs only the difference, paid once.`));
    return send(res, 200, storeFormPage(user));
  }
  if (pathname === '/stores/new' && method === 'POST') {
    if (db.storesOfUser(user.id).length >= TIERS[user.tier].stores) return redirect(res, '/dashboard');
    const form = await bodyForm(req);
    let logo = null;
    if (form.logo_data) logo = storage.putImage(Buffer.from(form.logo_data, 'base64'), form.logo_mime || 'image/png');
    const store = db.createStore(user.id, {
      slug: slugify(form.name || 'shop'), name: String(form.name || 'My Shop').slice(0, 80),
      whatsapp: cleanPhone(form.whatsapp), currency: form.currency || 'GBP',
      payment_instructions: form.payment_instructions || '', delivery_note: form.delivery_note || '',
      color: form.color || '#0e7a3d', logo_path: logo,
    });
    return redirect(res, `/stores/${store.id}/products/new`);
  }
  const editMatch = pathname.match(/^\/stores\/([\w-]+)\/edit$/);
  if (editMatch && (method === 'GET' || method === 'POST')) {
    const store = db.getStore(editMatch[1]);
    if (!store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    if (method === 'GET') return send(res, 200, storeFormPage(user, store));
    const form = await bodyForm(req);
    let logo = store.logo_path;
    if (form.logo_data) logo = storage.putImage(Buffer.from(form.logo_data, 'base64'), form.logo_mime || 'image/png');
    db.updateStore(store.id, {
      name: String(form.name || store.name).slice(0, 80), whatsapp: cleanPhone(form.whatsapp) || store.whatsapp,
      currency: form.currency || store.currency, payment_instructions: form.payment_instructions || '',
      delivery_note: form.delivery_note || '', color: form.color || store.color, logo_path: logo,
    });
    return redirect(res, '/dashboard');
  }
  const shareMatch = pathname.match(/^\/stores\/([\w-]+)\/share$/);
  if (shareMatch && method === 'GET') {
    const store = db.getStore(shareMatch[1]);
    if (!store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    return send(res, 200, sharePage(user, store, config.baseUrl));
  }

  // ----- products -----
  const newProdMatch = pathname.match(/^\/stores\/([\w-]+)\/products\/new$/);
  if (newProdMatch && method === 'GET') {
    const store = db.getStore(newProdMatch[1]);
    if (!store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    const creditsLeft = Math.max(0, TIERS[user.tier].aiCredits - db.aiUsedThisMonth(user.id));
    return send(res, 200, productFormPage(user, store, { creditsLeft, demoAi: aiMode() === 'mock', productCount: db.countProducts(store.id) }));
  }
  const listMatch = pathname.match(/^\/stores\/([\w-]+)\/products$/);
  if (listMatch && method === 'GET') {
    const store = db.getStore(listMatch[1]);
    if (!store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    return send(res, 200, productListPage(user, store, db.productsOfStore(store.id)));
  }
  if (listMatch && method === 'POST') {
    const store = db.getStore(listMatch[1]);
    if (!store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    const form = await bodyForm(req);
    if (db.countProducts(store.id) >= TIERS[user.tier].products)
      return send(res, 200, productListPage(user, store, db.productsOfStore(store.id)));
    let images = [];
    try { images = JSON.parse(form.images_json || '[]').filter((k) => typeof k === 'string').slice(0, 3); } catch {}
    db.createProduct(store.id, {
      title: String(form.title || 'Untitled').slice(0, 140), description: form.description || '',
      category: form.category || '', price: form.price === '' ? null : Number(form.price),
      images, status: form.publish ? 'published' : 'draft', ai_generated: form.ai_generated === '1',
    });
    return redirect(res, `/stores/${store.id}/products`);
  }
  const prodMatch = pathname.match(/^\/products\/([\w-]+)\/(toggle|delete)$/);
  if (prodMatch && method === 'POST') {
    const p = db.getProduct(prodMatch[1]);
    const store = p && db.getStore(p.store_id);
    if (!p || !store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    if (prodMatch[2] === 'toggle') db.updateProduct(p.id, { ...p, status: p.status === 'published' ? 'draft' : 'published' });
    else db.deleteProduct(p.id);
    return redirect(res, `/stores/${store.id}/products`);
  }

  // ----- demo product (REA blueprint order 4: never a dead-end empty state) -----
  const demoProdMatch = pathname.match(/^\/stores\/([\w-]+)\/demo-product$/);
  if (demoProdMatch && method === 'POST') {
    const store = db.getStore(demoProdMatch[1]);
    if (!store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    if (db.countProducts(store.id) < TIERS[user.tier].products) {
      db.createProduct(store.id, {
        title: 'Demo Product — Delete Me',
        description: 'A sample product, here so you can see your shop working straight away. Add your real products, then delete this one from the list below.',
        category: 'Demo', price: 10, images: [], status: 'published', ai_generated: false,
      });
    }
    return redirect(res, `/stores/${store.id}/products`);
  }

  // ----- CSV export (REA blueprint order 10: exit is easy and stated) -----
  const csvEsc = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const expMatch = pathname.match(/^\/stores\/([\w-]+)\/export\/(products|orders)\.csv$/);
  if (expMatch && method === 'GET') {
    const store = db.getStore(expMatch[1]);
    if (!store || store.user_id !== user.id) return send(res, 404, 'not found', 'text/plain');
    let rows;
    if (expMatch[2] === 'products') {
      rows = [['title', 'description', 'category', 'price', 'currency', 'status', 'ai_written', 'created_at'],
        ...db.productsOfStore(store.id).map((p) => [p.title, p.description || '', p.category || '', p.price ?? '', store.currency, p.status, p.ai_generated ? 'yes' : 'no', p.created_at])];
    } else {
      rows = [['date', 'customer', 'items', 'total', 'currency'],
        ...db.orderTapsOfStore(store.id, 1000).map((o) => [o.created_at, o.customer_name || '', JSON.parse(o.items).map((i) => `${i.title} x${i.qty}`).join('; '), o.total, store.currency])];
    }
    const csv = rows.map((r) => r.map(csvEsc).join(',')).join('\n');
    return send(res, 200, csv, 'text/csv; charset=utf-8', { 'Content-Disposition': `attachment; filename="${store.slug}-${expMatch[2]}.csv"` });
  }

  // ----- AI draft (credit-enforced) -----
  if (pathname === '/api/ai-draft' && method === 'POST') {
    const used = db.aiUsedThisMonth(user.id);
    const limit = TIERS[user.tier].aiCredits;
    if (used >= limit) return json(res, 402, { error: `This month's included AI writes (${limit}) are used up. You can still add products by typing them yourself — AI writes refresh next month, included with your one-time plan. You never pay again.` });
    const b = await bodyJson(req);
    const images = Array.isArray(b.images) ? b.images.slice(0, 3) : [];
    const draft = await draftProductCopy({ images, language: b.language || 'en', hint: String(b.hint || '').slice(0, 300) });
    const after = db.aiConsume(user.id);
    return json(res, 200, { draft, source: draft.source || aiMode(), creditsLeft: Math.max(0, limit - after) });
  }

  return send(res, 404, notFoundPage(user));
}

const server = createServer((req, res) => {
  handle(req, res).catch((e) => { console.error(e); if (!res.headersSent) send(res, 500, 'Server error', 'text/plain'); });
});
if (import.meta.url === `file://${process.argv[1]}`) {
  server.listen(config.port, () => console.log(`Snaplogue on ${config.baseUrl} (AI: ${aiMode()}, Whop bypass: ${whop.devBypass()})`));
}
export { server };
