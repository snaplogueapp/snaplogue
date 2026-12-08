// Data layer. Locally: node:sqlite. On Cloudflare: the same schema runs on D1
// and every query below is a plain prepared statement, so porting = swapping
// the three primitives (prepare/run/get/all) for D1's binding API.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, existsSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomBytes } from 'node:crypto';
import { config } from './config.js';
import * as storage from './storage.js';

const here = dirname(fileURLToPath(import.meta.url));
mkdirSync(config.dataDir, { recursive: true });
const db = new DatabaseSync(join(config.dataDir, 'dukaan.db'));
db.exec(readFileSync(join(here, '..', 'schema.sql'), 'utf8'));

export const id = () => randomUUID();
export const token = () => randomBytes(24).toString('hex');
const now = () => new Date().toISOString();
const q = {
  run: (sql, ...p) => db.prepare(sql).run(...p),
  get: (sql, ...p) => db.prepare(sql).get(...p),
  all: (sql, ...p) => db.prepare(sql).all(...p),
};

// ---------- users / auth ----------
export const getUserByEmail = (email) => q.get('SELECT * FROM users WHERE email = ?', email.toLowerCase());
export const getUserById = (uid) => q.get('SELECT * FROM users WHERE id = ?', uid);
export function upsertUser(email, fields = {}) {
  email = email.toLowerCase();
  let u = getUserByEmail(email);
  if (!u) {
    const uid = id();
    q.run('INSERT INTO users (id, email, whop_user_id, license_key, tier, created_at) VALUES (?,?,?,?,?,?)',
      uid, email, fields.whop_user_id || null, fields.license_key || null, fields.tier ?? null, now());
    u = getUserById(uid);
  } else if (Object.keys(fields).length) {
    const sets = [], vals = [];
    for (const k of ['whop_user_id', 'license_key', 'tier']) if (k in fields && fields[k] !== undefined) { sets.push(`${k} = ?`); vals.push(fields[k]); }
    if (sets.length) { q.run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, ...vals, u.id); u = getUserById(u.id); }
  }
  return u;
}
export const setUserTier = (uid, tier) => q.run('UPDATE users SET tier = ? WHERE id = ?', tier, uid);

export function createMagicToken(email) {
  const t = token();
  const exp = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  // One live link per person: asking again SUPERSEDES the older unused links
  // (used = 2), so the newest email is always the one that works — and a
  // superseded link can still be told apart from an expired or used one,
  // which is what magicTokenState below is for.
  q.run('UPDATE magic_tokens SET used = 2 WHERE email = ? AND used = 0', email.toLowerCase());
  q.run('INSERT INTO magic_tokens (token, email, expires_at) VALUES (?,?,?)', t, email.toLowerCase(), exp);
  return t;
}
export function consumeMagicToken(t) {
  const row = q.get('SELECT * FROM magic_tokens WHERE token = ?', t);
  if (!row || row.used || row.expires_at < now()) return null;
  q.run('UPDATE magic_tokens SET used = 1 WHERE token = ?', t);
  return row.email;
}
// Why a sign-in link did not work, in the user's terms — the verify page
// shows a distinct, truthful message per state (QA M5).
export function magicTokenState(t) {
  if (!t) return { state: 'invalid' };
  const row = q.get('SELECT * FROM magic_tokens WHERE token = ?', t);
  if (!row) return { state: 'invalid' };
  if (row.used === 2) return { state: 'replaced', email: row.email };
  if (row.used === 1) return { state: 'used', email: row.email };
  if (row.expires_at < now()) return { state: 'expired', email: row.email };
  return { state: 'ok', email: row.email };
}
export function createSession(userId) {
  const sid = token();
  q.run('INSERT INTO sessions (id, user_id, expires_at) VALUES (?,?,?)', sid, userId, new Date(Date.now() + 30 * 864e5).toISOString());
  return sid;
}
export const userForSession = (sid) => sid ? q.get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?', sid, now()) : null;
export const deleteSession = (sid) => q.run('DELETE FROM sessions WHERE id = ?', sid);

// ---------- stores ----------
export const storesOfUser = (uid) => q.all('SELECT * FROM stores WHERE user_id = ? ORDER BY created_at', uid);
export const getStore = (sid) => q.get('SELECT * FROM stores WHERE id = ?', sid);
export const getStoreBySlug = (slug) => q.get('SELECT * FROM stores WHERE slug = ?', slug);
export function createStore(userId, s) {
  const sid = id();
  q.run(`INSERT INTO stores (id, user_id, slug, name, logo_path, whatsapp, currency, payment_instructions, delivery_note, color, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    sid, userId, s.slug, s.name, s.logo_path || null, s.whatsapp, s.currency, s.payment_instructions || '', s.delivery_note || '', s.color || '#0e7a3d', now());
  return getStore(sid);
}
export function updateStore(sid, s) {
  q.run(`UPDATE stores SET name=?, logo_path=?, whatsapp=?, currency=?, payment_instructions=?, delivery_note=?, color=? WHERE id=?`,
    s.name, s.logo_path || null, s.whatsapp, s.currency, s.payment_instructions || '', s.delivery_note || '', s.color || '#0e7a3d', sid);
  return getStore(sid);
}

// ---------- products ----------
export const productsOfStore = (storeId, publishedOnly = false) =>
  q.all(`SELECT * FROM products WHERE store_id = ? ${publishedOnly ? "AND status='published'" : ''} ORDER BY created_at DESC`, storeId);
export const countProducts = (storeId) => q.get('SELECT COUNT(*) AS c FROM products WHERE store_id = ?', storeId).c;
export const getProduct = (pid) => q.get('SELECT * FROM products WHERE id = ?', pid);
export function createProduct(storeId, p) {
  const pid = id();
  q.run(`INSERT INTO products (id, store_id, title, description, category, price, images, status, ai_generated, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
    pid, storeId, p.title, p.description || '', p.category || '', p.price ?? null, JSON.stringify(p.images || []), p.status || 'draft', p.ai_generated ? 1 : 0, now());
  return getProduct(pid);
}
export function updateProduct(pid, p) {
  q.run('UPDATE products SET title=?, description=?, category=?, price=?, status=? WHERE id=?',
    p.title, p.description || '', p.category || '', p.price ?? null, p.status, pid);
  return getProduct(pid);
}
export const deleteProduct = (pid) => q.run('DELETE FROM products WHERE id = ?', pid);

// ---------- order taps ----------
export function logOrderTap(storeId, items, total, customerName) {
  q.run('INSERT INTO order_taps (id, store_id, items, total, customer_name, created_at) VALUES (?,?,?,?,?,?)',
    id(), storeId, JSON.stringify(items), total, customerName || '', now());
}
export const orderTapsOfStore = (storeId, limit = 50) =>
  q.all('SELECT * FROM order_taps WHERE store_id = ? ORDER BY created_at DESC LIMIT ?', storeId, limit);

// ---------- AI usage / credits ----------
const monthKey = () => new Date().toISOString().slice(0, 7);
export const aiUsedThisMonth = (uid) => (q.get('SELECT count FROM ai_usage WHERE user_id = ? AND month = ?', uid, monthKey()) || { count: 0 }).count;
export function aiConsume(uid) {
  q.run(`INSERT INTO ai_usage (user_id, month, count) VALUES (?,?,1)
         ON CONFLICT(user_id, month) DO UPDATE SET count = count + 1`, uid, monthKey());
  return aiUsedThisMonth(uid);
}

// ---------- demo shop (the honest proof object) ----------
// A real shop in the real schema, created through the same code paths as any
// seller's shop, so the pricing page can link a live catalogue that the
// product itself built. It is a BAKERY (our marketing shows cakes, so the
// showcase sells cakes), every product carries a real photo from
// src/assets/demo/, and it is badged as a sample shop with clearly sample
// payment details — no fake bank details presented as real (QA m4, M2).
// Seeded at server start; if an older seed is found (different products),
// the showcase is refreshed in place so a deploy updates it.
const DEMO_SAMPLES = [
  { title: 'Victoria Sponge Cake', description: 'Two light vanilla sponges with strawberry jam and fresh cream. Serves 8 to 10.', category: 'Cakes', price: 24, img: 'victoria-sponge.webp' },
  { title: 'Red Velvet Celebration Cake', description: 'Deep red layers with cream-cheese frosting, finished with fresh berries. Serves 12.', category: 'Cakes', price: 38, img: 'red-velvet.webp' },
  { title: 'Lemon Drizzle Loaf', description: 'Sharp, sticky lemon glaze over a soft butter loaf. Serves 6.', category: 'Bakes', price: 14, img: 'lemon-drizzle.webp' },
  { title: 'Chocolate Fudge Cake', description: 'Dark chocolate sponge under a glossy fudge icing. Serves 10.', category: 'Cakes', price: 32, img: 'chocolate-fudge.webp' },
  { title: 'Vanilla Cupcakes — Box of 6', description: 'Six vanilla cupcakes with swirled buttercream, boxed and ready to gift.', category: 'Cupcakes', price: 15, img: 'cupcakes.webp' },
];
const DEMO_FIELDS = {
  name: 'Marigold Lane Bakery — Sample Shop',
  whatsapp: '447700900123', // Ofcom reserved-for-fiction range: safe demo number
  currency: 'GBP',
  payment_instructions: 'SAMPLE — example payment details only:\nBank transfer: Example Bank, sort code 00-00-00, account 00000000\nCard payment: ask us for a payment link\nCash on delivery available locally',
  delivery_note: 'Baked to order — collection, or local delivery in 2 to 3 days',
  color: '#009555',
  logo_path: null,
};
function demoImageKey(file) {
  try {
    const path = join(here, 'assets', 'demo', file);
    if (!existsSync(path)) return null;
    return storage.putImage(readFileSync(path), 'image/webp');
  } catch { return null; }
}
export function ensureDemoStore() {
  const user = upsertUser('demo@dukaan-ai.example', { tier: 'shop' });
  let store = getStoreBySlug('demo');
  if (!store) store = createStore(user.id, { slug: 'demo', ...DEMO_FIELDS });
  const current = productsOfStore(store.id);
  const wantTitles = new Set(DEMO_SAMPLES.map((s) => s.title));
  const upToDate = current.length === DEMO_SAMPLES.length
    && current.every((p) => wantTitles.has(p.title) && JSON.parse(p.images || '[]').length > 0);
  if (upToDate) return;
  updateStore(store.id, DEMO_FIELDS);
  for (const p of current) deleteProduct(p.id);
  for (const s of DEMO_SAMPLES) {
    const key = demoImageKey(s.img);
    createProduct(store.id, {
      title: s.title, description: s.description, category: s.category, price: s.price,
      images: key ? [key] : [], status: 'published', ai_generated: true,
    });
  }
}

// ---------- feedback / admin ----------
export const addFeedback = (userId, email, message) =>
  q.run('INSERT INTO feedback (id, user_id, email, message, created_at) VALUES (?,?,?,?,?)', id(), userId || null, email || '', message, now());
export const allFeedback = () => q.all('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200');
export const allUsers = () => q.all('SELECT * FROM users ORDER BY created_at DESC LIMIT 200');
export const allStores = () => q.all('SELECT s.*, u.email AS owner_email FROM stores s JOIN users u ON u.id = s.user_id ORDER BY s.created_at DESC LIMIT 200');
