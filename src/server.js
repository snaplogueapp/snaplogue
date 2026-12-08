// Snaplogue — server. Zero-dependency Node http server.
// Structure mirrors a Cloudflare Worker (fetch-style routing, env config,
// D1-shaped data layer, R2-shaped storage) so the deploy port is mechanical:
// see DEPLOY.md.
import { createServer } from 'node:http';
import { parse } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { config, TIERS, CURRENCIES, money } from './config.js';
import * as db from './db.js';
import * as storage from './storage.js';
import * as whop from './whop.js';
import { draftProductCopy, aiMode } from './ai.js';
import { sendMagicLinkEmail } from './mail.js';
import { qrSvg } from './qr.js';
import { landingPage, loginPage, noAccessPage, esc } from './views.js';
import { dashboardPage, storeFormPage, productListPage, productFormPage, sharePage, adminPage, storefrontPage } from './app-views.js';

// ---------- helpers ----------
const send = (res, status, body, type = 'text/html; charset=utf-8', extra = {}) => {
  res.writeHead(status, { 'Content-Type': type, ...extra });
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
const sessionCookie = (sid) => ({ 'Set-Cookie': `duk_session=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}` });
const currentUser = (req) => db.userForSession(cookies(req).duk_session);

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
  if (pathname === '/' && method === 'GET') return send(res, 200, landingPage(currentUser(req)));

  if (pathname.startsWith('/uploads/') && method === 'GET') {
    const key = pathname.slice('/uploads/'.length);
    const buf = storage.readImage(key);
    if (!buf) return send(res, 404, 'not found', 'text/plain');
    return send(res, 200, buf, storage.mimeFor(key), { 'Cache-Control': 'public, max-age=86400' });
  }

  if (pathname.startsWith('/s/') && method === 'GET') {
    const store = db.getStoreBySlug(pathname.slice(3));
    if (!store) return send(res, 404, 'Shop not found', 'text/plain');
    return send(res, 200, storefrontPage(store, db.productsOfStore(store.id, true)));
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
    const items = b.items.map((i) => ({ title: String(i.title || '').slice(0, 120), qty: Math.max(1, Number(i.qty) || 1), price: Number(i.price) || 0 }));
    const total = items.reduce((a, i) => a + i.qty * i.price, 0);
    db.logOrderTap(store.id, items, total, b.customerName || '');
    const lines = [
      `*New Order — ${store.name}*`,
      '--------------------------',
      ...items.map((i, n) => `${n + 1}. ${i.title} x${i.qty} — ${money(store.currency, i.qty * i.price)}`),
      '--------------------------',
      `*Total: ${money(store.currency, total)}*`,
    ];
    if (b.customerName) lines.push(`Name: ${b.customerName}`);
    if (b.customerAddress) lines.push(`Address: ${b.customerAddress}`);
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
      return json(res, 400, { error: 'email must be a @demo.snaplogue address (e.g. miles-kitchen@demo.snaplogue)' });
    }
    const tier = ['starter', 'shop', 'agency'].includes(b.tier) ? b.tier : 'shop';
    const name = String(b.name || '').trim().slice(0, 80);
    if (!name) return json(res, 400, { error: 'name is required' });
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
      return json(res, 409, { error: `tier ${tier} allows ${TIERS[tier].stores} shop(s) and this account already has one` });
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
    if (!email.includes('@')) return send(res, 200, loginPage({ error: 'That email doesn’t look quite right — mind checking it?', devBypass: whop.devBypass() }));
    db.upsertUser(email);
    const t = db.createMagicToken(email);
    const link = `${config.baseUrl}/auth/verify?token=${t}`;
    console.log(`[auth] magic link for ${email}: ${link}`);
    // Real delivery when Brevo is configured; a no-op otherwise, and it
    // never throws — a mail failure must not break this page's response.
    await sendMagicLinkEmail(email, link);
    if (config.devMode) return send(res, 200, loginPage({ devLink: link, devBypass: whop.devBypass() }));
    return send(res, 200, loginPage({ devLink: '' }).replace('</form>', '</form><p class="note">Check your inbox — your sign-in link is on its way. It works for the next 15 minutes.</p>'));
  }
  if (pathname === '/auth/verify' && method === 'GET') {
    const email = db.consumeMagicToken(query.token || '');
    if (!email) return send(res, 200, loginPage({ error: 'That link’s expired or already been used — they only work once. Pop your email in below and we’ll send you a fresh one.' }));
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
    if (!whop.devBypass()) return send(res, 403, 'Dev bypass is OFF.', 'text/plain');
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
    if (!b.data) return json(res, 400, { error: 'no-data' });
    const key = storage.putImage(Buffer.from(b.data, 'base64'), b.mime || 'image/jpeg');
    return json(res, 200, { key, url: storage.imageUrl(key) });
  }

  if (!user.tier) return send(res, 200, noAccessPage(user));

  if (pathname === '/dashboard' && method === 'GET') {
    const stores = db.storesOfUser(user.id);
    const tapsByStore = {};
    for (const s of stores) tapsByStore[s.id] = db.orderTapsOfStore(s.id, 8);
    return send(res, 200, dashboardPage(user, stores, { used: db.aiUsedThisMonth(user.id) }, tapsByStore));
  }

  if (pathname === '/feedback' && method === 'POST') {
    const form = await bodyForm(req);
    if (form.message) db.addFeedback(user.id, user.email, String(form.message).slice(0, 2000));
    return redirect(res, '/dashboard');
  }

  if (pathname === '/admin' && method === 'GET') {
    if (user.email !== config.adminEmail) return send(res, 403, 'Admins only.', 'text/plain');
    return send(res, 200, adminPage(user, db.allUsers(), db.allStores(), db.allFeedback()));
  }

  // ----- stores -----
  if (pathname === '/stores/new' && method === 'GET') {
    if (db.storesOfUser(user.id).length >= TIERS[user.tier].stores)
      return send(res, 200, storeFormPage(user, null, `Your ${TIERS[user.tier].name} plan includes ${TIERS[user.tier].stores} shop${TIERS[user.tier].stores > 1 ? 's' : ''} — want another one? You can upgrade on Whop whenever you like.`));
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
        description: 'We popped this in so you can see your shop working straight away. Add your real products, then delete this one from the list below — it won’t be missed.',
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

  return send(res, 404, 'Not found', 'text/plain');
}

const server = createServer((req, res) => {
  handle(req, res).catch((e) => { console.error(e); if (!res.headersSent) send(res, 500, 'Server error', 'text/plain'); });
});
if (import.meta.url === `file://${process.argv[1]}`) {
  server.listen(config.port, () => console.log(`Snaplogue on ${config.baseUrl} (AI: ${aiMode()}, Whop bypass: ${whop.devBypass()})`));
}
export { server };
