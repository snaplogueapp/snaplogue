// Data layer. Locally: node:sqlite. On Cloudflare: the same schema runs on D1
// and every query below is a plain prepared statement, so porting = swapping
// the three primitives (prepare/run/get/all) for D1's binding API.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomBytes } from 'node:crypto';
import { config } from './config.js';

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
  q.run('INSERT INTO magic_tokens (token, email, expires_at) VALUES (?,?,?)', t, email.toLowerCase(), exp);
  return t;
}
export function consumeMagicToken(t) {
  const row = q.get('SELECT * FROM magic_tokens WHERE token = ?', t);
  if (!row || row.used || row.expires_at < now()) return null;
  q.run('UPDATE magic_tokens SET used = 1 WHERE token = ?', t);
  return row.email;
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

// ---------- demo shop (REA blueprint order 11: the honest proof object) ----------
// A real shop in the real schema, created through the same code paths as any
// seller's shop, so the pricing page can link a live catalogue that the
// product itself built. Idempotent; seeded at server start.
export function ensureDemoStore() {
  if (getStoreBySlug('demo')) return;
  const user = upsertUser('demo@dukaan-ai.example', { tier: 'shop' });
  const store = createStore(user.id, {
    slug: 'demo',
    name: 'Marigold Lane — Sample Shop',
    whatsapp: '447700900123', // Ofcom reserved-for-fiction range: safe demo number
    currency: 'GBP',
    payment_instructions: 'Bank transfer: Marigold Lane Ltd, sort code 04-06-75, account 12345678\nCard payment: ask us for a payment link\nCash on Delivery available in the UK',
    delivery_note: 'Delivery in 2–3 days across the UK',
    color: '#0e7a3d',
    logo_path: null,
  });
  const samples = [
    { title: 'Hand-Embroidered Lawn Kurti — Sage Green', description: 'A breathable lawn kurti with delicate hand embroidery at the neckline. Easy daytime fit, sizes S to XL, made for British summers and easy layering.', category: 'Women / Kurtis', price: 38 },
    { title: 'Sterling Silver Jhumka Earrings', description: 'Classic bell-shaped jhumkas in 925 sterling silver with a soft antique finish. Light enough for all-day wear, boxed ready for gifting.', category: 'Jewellery', price: 18 },
    { title: 'Saffron & Cardamom Biscuit Box (500g)', description: 'Small-batch butter biscuits baked with real saffron and crushed cardamom. Sealed box of about 24 biscuits — ships anywhere in the UK.', category: 'Food / Bakery', price: 12 },
    { title: 'Block-Print Cotton Tote Bag', description: 'Sturdy cotton tote with a hand block-printed floral panel. Fits a 13-inch laptop, groceries, or a change of clothes for the gym run.', category: 'Accessories', price: 16 },
    { title: 'Rose Attar Roll-On Perfume (10ml)', description: 'Alcohol-free rose attar in a travel roll-on. One swipe lasts the working day; the 10ml bottle slips into any handbag.', category: 'Beauty', price: 22 },
  ];
  for (const p of samples) createProduct(store.id, { ...p, images: [], status: 'published', ai_generated: true });
}

// ---------- feedback / admin ----------
export const addFeedback = (userId, email, message) =>
  q.run('INSERT INTO feedback (id, user_id, email, message, created_at) VALUES (?,?,?,?,?)', id(), userId || null, email || '', message, now());
export const allFeedback = () => q.all('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200');
export const allUsers = () => q.all('SELECT * FROM users ORDER BY created_at DESC LIMIT 200');
export const allStores = () => q.all('SELECT s.*, u.email AS owner_email FROM stores s JOIN users u ON u.id = s.user_id ORDER BY s.created_at DESC LIMIT 200');
