// Seller-side pages (dashboard, wizard, products, share kit, admin) + the
// public storefront. Storefront is mobile-first: cheap phones are the device.
import { esc, page, PROMISE, CREDIT_LINE } from './views.js';
import { TIERS, CURRENCIES, money } from './config.js';

const dashNav = (user) => `<p style="color:var(--mut);font-size:14px">You're in as <b>${esc(user.email)}</b> · Your plan: <b>${user.tier ? TIERS[user.tier].name + ' — $' + TIERS[user.tier].price + ' one-time' : 'none yet'}</b></p>`;

export function dashboardPage(user, stores, usage, tapsByStore) {
  const t = TIERS[user.tier];
  const storeCards = stores.map((s) => {
    const taps = tapsByStore[s.id] || [];
    return `<div class="card"><h3>${esc(s.name)}</h3>
    <p>Shop link: <a href="/s/${esc(s.slug)}" target="_blank">/s/${esc(s.slug)}</a></p>
    <p style="margin-top:8px"><a class="btn small" href="/stores/${s.id}/products/new">+ Add product</a>
    <a class="btn small ghost" href="/stores/${s.id}/products">Products</a>
    <a class="btn small ghost" href="/stores/${s.id}/share">Share kit</a>
    <a class="btn small ghost" href="/stores/${s.id}/edit">Settings</a></p>
    <h4 style="margin:14px 0 4px">Latest orders from WhatsApp</h4>
    ${taps.length ? `<ul style="padding-left:18px;color:var(--mut)">${taps.slice(0, 8).map((o) => `<li>${esc(new Date(o.created_at).toLocaleString())} — ${esc(o.customer_name || 'Customer')} — <b>${money(s.currency, o.total)}</b> (${JSON.parse(o.items).length} items)</li>`).join('')}</ul>` : '<p style="color:var(--mut)">Nothing here yet — share your shop link and the first order will land in your WhatsApp.</p>'}
    </div>`;
  }).join('');
  const body = `
  <h2 style="margin:26px 0 4px">Your dashboard</h2>${dashNav(user)}
  <div class="card" style="margin:14px 0">
    <h3 style="margin-top:0">AI writes this month: ${usage.used} of ${t.aiCredits} used</h3>
    <div style="background:#eee;border-radius:99px;height:12px;overflow:hidden"><div style="background:var(--green);height:12px;width:${Math.min(100, Math.round(usage.used / t.aiCredits * 100))}%"></div></div>
    <p style="color:var(--mut);margin-top:8px">${esc(CREDIT_LINE)} Used them all? You can still add products by typing them in yourself — your shop never closes.</p>
  </div>
  ${stores.length < t.stores ? `<p><a class="btn" href="/stores/new">+ Create a shop</a></p>` : ''}
  <div class="grid">${storeCards || '<div class="card"><h3>No shop yet</h3><p>Let’s fix that — your first shop takes about 2 minutes to set up.</p></div>'}</div>
  <div class="card" style="margin-top:18px"><h3 style="margin-top:0">Something bugging you?</h3>
    <p style="color:var(--mut)">Tell us. What sellers ask for is what gets built next — and fixes go out fast.</p>
    <form method="post" action="/feedback"><textarea name="message" rows="3" required placeholder="What would make Snaplogue better for your shop?"></textarea>
    <button class="btn small">Send feedback</button></form>
  </div>`;
  return page('Dashboard', body, { user });
}

// REA blueprint orders 1+3: the create wizard is exactly 4 fields (shop name,
// WhatsApp number, currency, payment instructions picked from templates).
// Logo, colour and delivery note are Settings — optional, skippable, later.
const PAY_TEMPLATES = ['Bank transfer: ', 'Card payment: ', 'Cash on Delivery', 'JazzCash: ', 'Easypaisa: ', 'PayPal: '];

export function storeFormPage(user, store = null, error = '') {
  if (!store) {
    const defaults = 'Bank transfer: \nCard payment: \nCash on Delivery';
    const body = `<div class="formbox" style="max-width:560px">
  <h2 style="margin-top:0">Set up your shop</h2>
  <p style="color:var(--mut)">Four quick answers — then you add your first product, which can be live in about a minute. Logo, colours and delivery details live in Settings; skip them for now.</p>
  ${error ? `<p class="err">${esc(error)}</p>` : ''}
  <form method="post" action="/stores/new" id="storeForm">
    <label>1 · Shop name</label><input name="name" required placeholder="e.g. Marigold Lane" autocomplete="off">
    <label>2 · WhatsApp number (orders come here — with country code)</label>
    <input name="whatsapp" required placeholder="447700900123" inputmode="numeric">
    <p class="note" style="margin:-4px 0 13px">Your WhatsApp stays exactly as it is. Nothing to delete, nothing to verify.</p>
    <label>3 · Currency</label><select name="currency">${Object.keys(CURRENCIES).map((c) => `<option ${c === 'GBP' ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <label>4 · How customers pay you (tap to pick — shown on your shop page)</label>
    <div id="payChips">${PAY_TEMPLATES.map((t) => `<button type="button" class="chip" data-line="${esc(t)}">${esc(t.replace(/: $/, ''))}</button>`).join('')}</div>
    <textarea name="payment_instructions" id="payText" rows="4">${esc(defaults)}</textarea>
    <button class="btn" style="width:100%">Create my shop — next: add your first product</button>
  </form></div>
  <script>
  const ta=document.getElementById('payText');
  const chips=[...document.querySelectorAll('#payChips .chip')];
  function syncChips(){const lines=ta.value.split('\\n').map(s=>s.trim());chips.forEach(ch=>{const base=ch.dataset.line.trim();ch.classList.toggle('on',lines.some(l=>l===base||l.startsWith(base.replace(/:$/,'')+':')));});}
  chips.forEach(ch=>ch.addEventListener('click',()=>{const line=ch.dataset.line;const lines=ta.value.split('\\n').filter(s=>s.trim());
    const base=line.trim().replace(/:$/,'');const idx=lines.findIndex(l=>l.trim()===line.trim()||l.startsWith(base+':'));
    if(idx>=0)lines.splice(idx,1);else lines.push(line);ta.value=lines.join('\\n');syncChips();}));
  syncChips();
  </script>`;
    return page('Set up your shop', body, { user });
  }
  const s = store;
  const body = `<div class="formbox" style="max-width:560px">
  <h2 style="margin-top:0">${store ? 'Shop settings' : 'Set up your shop'}</h2>
  <p style="color:var(--mut)">Takes about two minutes — and nothing here is set in stone. Change any of it later.</p>
  ${error ? `<p class="err">${esc(error)}</p>` : ''}
  <form method="post" action="${store ? `/stores/${store.id}/edit` : '/stores/new'}" id="storeForm">
    <label>Shop name</label><input name="name" required value="${esc(s.name)}" placeholder="e.g. Gulnaar Boutique">
    <label>WhatsApp number (orders come here — with country code)</label>
    <input name="whatsapp" required value="${esc(s.whatsapp)}" placeholder="923001234567">
    <label>Currency</label><select name="currency">${Object.keys(CURRENCIES).map((c) => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <label>How customers pay you (shown on your shop page)</label>
    <textarea name="payment_instructions" rows="4">${esc(s.payment_instructions)}</textarea>
    <label>Delivery note (optional)</label><input name="delivery_note" value="${esc(s.delivery_note)}" placeholder="e.g. Delivery in 2–3 days, Rs 250 nationwide">
    <label>Brand colour</label><input type="color" name="color" value="${esc(s.color || '#0e7a3d')}" style="height:44px;padding:4px">
    <label>Logo (optional, one image)</label><input type="file" id="logoFile" accept="image/*">
    <input type="hidden" name="logo_data" id="logoData"><input type="hidden" name="logo_mime" id="logoMime">
    <button class="btn" style="width:100%">${store ? 'Save settings' : 'Create my shop'}</button>
  </form></div>
  <script>
  const f=document.getElementById('logoFile');
  f.addEventListener('change',()=>{const file=f.files[0];if(!file)return;const r=new FileReader();
    r.onload=()=>{document.getElementById('logoData').value=r.result.split(',')[1];document.getElementById('logoMime').value=file.type;};r.readAsDataURL(file);});
  </script>`;
  return page(store ? 'Shop settings' : 'Set up your shop', body, { user });
}

// REA blueprint order 2: progress strip toward a full-looking catalogue (5),
// and at 5 the share kit surfaces. Shared by the list and add-product pages.
export const progressStrip = (store, count) => count >= 5
  ? `<div class="note" style="margin:14px 0"><b>Nice — your catalogue looks properly full now (${count} products).</b> Time to share it: <a class="btn small" href="/stores/${store.id}/share">Get your share kit (link + QR + bio text)</a></div>`
  : `<div class="card" style="margin:14px 0"><b>${count} of 5 products</b> — ${5 - count} more and your catalogue looks full. Then it's share time.
     <div style="background:#eee;border-radius:99px;height:10px;overflow:hidden;margin-top:8px"><div style="background:var(--green);height:10px;width:${count * 20}%"></div></div></div>`;

// REA blueprint order 4: an empty shop is never a dead end — names + prices
// now (photos later), or a one-click demo product the seller deletes whenever.
const emptyShopCard = (store) => `<div class="card"><h3 style="margin-top:0">Your shop's live — it just needs its first product</h3>
  <p style="color:var(--mut)">No photos handy? No problem — start with <b>names + prices</b> in the add-product form and add the photos whenever. Or, if you'd like to see the shop working first:</p>
  <form method="post" action="/stores/${store.id}/demo-product"><button class="btn ghost small">Add a demo product (delete it whenever)</button></form></div>`;

export function productListPage(user, store, products) {
  const rows = products.map((p) => {
    const img = JSON.parse(p.images || '[]')[0];
    return `<div class="card" style="display:flex;gap:14px;align-items:center">
    ${img ? `<img src="/uploads/${esc(img)}" style="width:64px;height:64px;object-fit:cover;border-radius:10px">` : ''}
    <div style="flex:1"><b>${esc(p.title)}</b> ${p.ai_generated ? '<span style="color:var(--green);font-size:12px">AI-written</span>' : ''}<br>
    <span style="color:var(--mut)">${esc(p.category || '')} · ${p.price != null ? money(store.currency, p.price) : 'no price'} · <b>${p.status}</b></span></div>
    <form method="post" action="/products/${p.id}/toggle"><button class="btn small ghost">${p.status === 'published' ? 'Unpublish' : 'Publish'}</button></form>
    <form method="post" action="/products/${p.id}/delete" onsubmit="return confirm('Delete this product?')"><button class="btn small" style="background:#b3352c">Delete</button></form>
    </div>`;
  }).join('');
  const body = `<h2 style="margin:26px 0 4px">${esc(store.name)} — products</h2>${dashNav(user)}
  ${progressStrip(store, products.length)}
  <p><a class="btn" href="/stores/${store.id}/products/new">+ Add product</a> <a class="btn ghost" href="/dashboard">Back to dashboard</a>
  <a class="btn ghost" href="/stores/${store.id}/export/products.csv">Export products (CSV)</a>
  <a class="btn ghost" href="/stores/${store.id}/export/orders.csv">Export orders (CSV)</a></p>
  <p style="color:var(--mut);font-size:14px">Your data is yours, full stop — download your product list or order log whenever you like, in one click.</p>
  <div style="display:grid;gap:12px;margin-top:14px">${rows || emptyShopCard(store)}</div>`;
  return page('Products', body, { user });
}

export function productFormPage(user, store, { creditsLeft, demoAi = false, productCount = 0 }) {
  const sym = CURRENCIES[store.currency] || store.currency;
  const body = `<h2 style="margin:26px 0 4px">Add a product to ${esc(store.name)}</h2>${dashNav(user)}
  ${progressStrip(store, productCount)}
  ${productCount === 0 ? '<p class="note">Your first product can be live in about a minute: one photo, a quick look at the words, publish. No photos handy? Type names + prices below and add photos later — or use the demo product on your products page to see the shop working first.</p>' : ''}
  ${demoAi ? '<p class="err"><b>Demo AI mode:</b> there’s no Gemini API key connected on this copy, so the writer is using sample wording for now. Connect a key and this same button calls the real Gemini vision API on your photos.</p>' : ''}
  <div class="prodwrap">
  <div>
  <div class="card" style="margin-bottom:18px">
    <h3 style="margin-top:0">✨ The fast way — let the photos do the work</h3>
    <p style="color:var(--mut)">Add 1–3 photos and the AI writes the title, description and category for you. Give it a quick read, set your price, hit publish.
    <br><b>${creditsLeft}</b> AI writes left this month. ${esc(CREDIT_LINE)}</p>
    <label>Product photos</label><input type="file" id="aiFiles" accept="image/*" multiple>
    <label>Language for the writing</label>
    <select id="aiLang"><option value="en" selected>English</option><option value="es">Spanish</option><option value="ur">Urdu</option><option value="roman">Roman Urdu</option></select>
    <label>Anything the AI should know? (optional)</label>
    <input id="aiHint" placeholder="e.g. pure cotton, sizes S–L, made in Lahore">
    <button class="btn" id="aiBtn" type="button">Write my product with AI</button>
    <p id="aiMsg" style="color:var(--mut)"></p>
  </div>
  <form method="post" action="/stores/${store.id}/products" id="pForm" class="card">
    <input type="hidden" name="images_json" id="imagesJson" value="[]">
    <input type="hidden" name="ai_generated" id="aiGen" value="0">
    <label>Title</label><input name="title" id="fTitle" required placeholder="Product title">
    <label>Description</label><textarea name="description" id="fDesc" rows="4"></textarea>
    <label>Category</label><input name="category" id="fCat" placeholder="e.g. Women / Kurtis">
    <label>Price (${esc(store.currency)})</label><input name="price" id="fPrice" type="number" step="0.01" min="0" placeholder="0">
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="publish" checked style="width:auto;margin:0"> Publish now (visible on my shop)</label>
    <button class="btn" style="width:100%">Save product</button>
  </form>
  <p style="color:var(--mut);font-size:14px">No photos? Just type it in yourself — products you write by hand are always free and never touch your credits.</p>
  </div>
  <aside class="pv">
    <p style="font-weight:700;margin:0 0 8px">Live preview — your shop, as customers see it</p>
    <div class="pv-card">
      <img id="pvImg" alt="Product photo preview" style="display:none">
      <div class="pv-noimg" id="pvNoimg">Your photo appears here</div>
      <div class="pv-body">
        <div class="pv-title" id="pvTitle">Your product title</div>
        <div class="pv-cat" id="pvCat"></div>
        <p class="pv-desc" id="pvDesc">Whatever gets written — by the AI or by you — shows up here as you go.</p>
        <div class="pv-price" id="pvPrice">${esc(sym)} 0</div>
      </div>
    </div>
    <p style="color:var(--mut);font-size:13px">This little card is your actual shop page, filling up as you type. What you see here is what your customers get.</p>
  </aside>
  </div>
  <script>
  const uploaded=[];
  const SYM=${JSON.stringify(sym)};
  const pvT=document.getElementById('pvTitle'),pvC=document.getElementById('pvCat'),pvD=document.getElementById('pvDesc'),pvP=document.getElementById('pvPrice'),pvImg=document.getElementById('pvImg'),pvNo=document.getElementById('pvNoimg');
  function updPv(){
    pvT.textContent=document.getElementById('fTitle').value||'Your product title';
    pvC.textContent=document.getElementById('fCat').value||'';
    pvD.textContent=document.getElementById('fDesc').value||'Whatever gets written — by the AI or by you — shows up here as you go.';
    const v=parseFloat(document.getElementById('fPrice').value||'0');
    pvP.textContent=SYM+' '+(isNaN(v)?'0':v.toLocaleString());
  }
  ['fTitle','fDesc','fCat','fPrice'].forEach(id=>document.getElementById(id).addEventListener('input',updPv));
  document.getElementById('aiFiles').addEventListener('change',(e)=>{
    const f=e.target.files[0]; if(!f)return;
    pvImg.src=URL.createObjectURL(f); pvImg.style.display='block'; pvNo.style.display='none';
  });
  async function fileToB64(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result.split(',')[1]);r.onerror=rej;r.readAsDataURL(file);});}
  document.getElementById('aiBtn').addEventListener('click', async ()=>{
    const files=[...document.getElementById('aiFiles').files].slice(0,3);
    const msg=document.getElementById('aiMsg');
    if(!files.length){msg.textContent='Pick at least one photo first — the AI needs something to look at.';return;}
    msg.textContent='Sending your photos up…';
    const images=[];
    for(const f of files){const data=await fileToB64(f);
      const up=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,mime:f.type})});
      const uj=await up.json(); if(uj.key){uploaded.push(uj.key);} images.push({data,mime:f.type});}
    document.getElementById('imagesJson').value=JSON.stringify(uploaded);
    msg.textContent='Writing your product now — a few seconds…';
    const res=await fetch('/api/ai-draft',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({images,language:document.getElementById('aiLang').value,hint:document.getElementById('aiHint').value})});
    const d=await res.json();
    if(!res.ok){msg.textContent=d.error||'Hmm, that didn’t work — try once more.';return;}
    document.getElementById('fTitle').value=d.draft.title||'';
    document.getElementById('fDesc').value=d.draft.description||'';
    document.getElementById('fCat').value=d.draft.category||'';
    if(d.draft.suggestedPrice) document.getElementById('fPrice').value=d.draft.suggestedPrice;
    document.getElementById('aiGen').value='1';
    updPv();
    msg.textContent='Done — written by '+(d.source==='gemini'?'the live Gemini AI':'the demo writer (sample wording, no API key connected)')+'. Give it a read, set your price, and save. Credits left: '+d.creditsLeft;
  });
  </script>`;
  return page('Add product', body, { user });
}

export function sharePage(user, store, baseUrl) {
  const url = `${baseUrl}/s/${store.slug}`;
  const bio = `🛍️ Shop ${store.name} — tap the link to see our catalogue & order on WhatsApp 👇\n${url}`;
  const body = `<h2 style="margin:26px 0 4px">Share kit — ${esc(store.name)}</h2>${dashNav(user)}
  <div class="grid">
    <div class="card"><h3>Your shop link</h3><p><a href="${esc(url)}" target="_blank">${esc(url)}</a></p>
      <p style="color:var(--mut)">This is the link to share everywhere — Instagram bio, WhatsApp status, your groups. Every order placed through it lands straight in your WhatsApp.</p></div>
    <div class="card" style="text-align:center"><h3>QR code</h3><img src="/qr/${esc(store.slug)}.svg" alt="QR code for your shop" style="width:200px;height:200px">
      <p style="color:var(--mut)">Print it for the shop counter, or stick it on your parcel slips. (Right-click or long-press to save it.)</p></div>
    <div class="card"><h3>Ready-made bio text</h3><pre style="white-space:pre-wrap;background:#f4f1ea;padding:12px;border-radius:10px">${esc(bio)}</pre>
      <p style="color:var(--mut)">Written for you — just copy it, paste it into your bio, done.</p></div>
  </div>
  <p><a class="btn ghost" href="/dashboard">Back to dashboard</a></p>`;
  return page('Share kit', body, { user });
}

export function adminPage(user, users, stores, feedback) {
  const body = `<h2 style="margin:26px 0 4px">Admin</h2>${dashNav(user)}
  <div class="card"><h3>Users (${users.length})</h3><ul style="padding-left:18px;color:var(--mut)">
    ${users.map((u) => `<li>${esc(u.email)} — plan: <b>${esc(u.tier || 'none')}</b> — joined ${esc(u.created_at.slice(0, 10))}</li>`).join('')}</ul></div>
  <div class="card" style="margin-top:14px"><h3>Shops (${stores.length})</h3><ul style="padding-left:18px;color:var(--mut)">
    ${stores.map((s) => `<li><a href="/s/${esc(s.slug)}">${esc(s.name)}</a> — ${esc(s.owner_email)}</li>`).join('')}</ul></div>
  <div class="card" style="margin-top:14px"><h3>Feedback (${feedback.length})</h3>
    ${feedback.map((f) => `<p style="border-top:1px solid var(--line);padding-top:8px"><b>${esc(f.email || 'user')}</b> <span style="color:var(--mut)">${esc(f.created_at.slice(0, 16).replace('T', ' '))}</span><br>${esc(f.message)}</p>`).join('') || '<p style="color:var(--mut)">Nothing yet — sellers have been quiet.</p>'}</div>`;
  return page('Admin', body, { user });
}

// ---------------- public storefront ----------------
// Professional shop page: branded header, category filter chips, clickable
// product view (overlay, basket-preserving), sticky basket bar, footer.
// The .p-card / data-title / data-price / .p-desc / .p-cat markup contract is
// kept — demo photo tooling parses those exact hooks.
const BAG_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 8h14l-1.2 12.1a1.8 1.8 0 0 1-1.8 1.9H8a1.8 1.8 0 0 1-1.8-1.9L5 8Z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/></svg>';

export function storefrontPage(store, products) {
  const cats = [];
  for (const p of products) if (p.category && !cats.includes(p.category)) cats.push(p.category);
  const cards = products.map((p) => {
    const img = JSON.parse(p.images || '[]')[0];
    return `<article class="p-card" data-id="${p.id}" data-title="${esc(p.title)}" data-price="${p.price ?? ''}" data-cat="${esc(p.category || '')}">
      <button type="button" class="p-view" data-view="${p.id}" aria-label="View ${esc(p.title)}">
      ${img ? `<img src="/uploads/${esc(img)}" alt="${esc(p.title)}" loading="lazy">` : `<span class="noimg">${BAG_SVG}<span>No photo</span></span>`}
      </button>
      <div class="p-body">
      <button type="button" class="p-title" data-view="${p.id}">${esc(p.title)}</button>
      ${p.category ? `<div class="p-cat">${esc(p.category)}</div>` : ''}
      <p class="p-desc">${esc(p.description || '')}</p>
      <div class="p-row"><span class="p-price">${p.price != null ? money(store.currency, p.price) : 'Ask for price'}</span>
      <span class="qty"><button type="button" class="qbtn minus" data-act="minus" aria-label="Remove one ${esc(p.title)}">−</button><span class="qval" aria-live="polite">0</span><button type="button" class="qbtn plus" data-act="plus" aria-label="Add one ${esc(p.title)}">+</button></span></div></div></article>`;
  }).join('');
  const chips = cats.length > 1 ? `<nav class="chips" aria-label="Categories">
    <button type="button" class="chip on" data-filter="">All</button>${cats.map((c) => `<button type="button" class="chip" data-filter="${esc(c)}">${esc(c)}</button>`).join('')}
  </nav>` : '';
  const jsProducts = products.map((p) => ({
    id: p.id, title: p.title, price: p.price == null ? null : Number(p.price),
    priceText: p.price != null ? money(store.currency, p.price) : 'Ask for price',
    desc: p.description || '', cat: p.category || '',
    img: (JSON.parse(p.images || '[]')[0] || ''),
  }));
  const productsJson = JSON.stringify(jsProducts).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(store.name)} — order on WhatsApp</title>
<meta name="description" content="${esc(store.name)} — browse the catalogue and order on WhatsApp.">
<style>
:root{--brand:${esc(store.color || '#0e7a3d')};--brand-dark:color-mix(in srgb,var(--brand) 62%,#052e1b);--amber:#f2a81d;--ink:#12211a;--mut:#5a6b62;--line:#e5e0d5;--wa:#25d366}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f6f4ee;color:var(--ink);-webkit-font-smoothing:antialiased}
button{font:inherit}
/* header */
.head{background:linear-gradient(150deg,var(--brand) 0%,var(--brand-dark) 100%);color:#fff;padding:30px 16px 26px;text-align:center;box-shadow:0 2px 14px rgba(6,40,24,.25)}
.logo{width:78px;height:78px;border-radius:50%;object-fit:cover;background:#fff;border:3px solid rgba(255,255,255,.85);box-shadow:0 3px 10px rgba(0,0,0,.25)}
.head .initial{width:78px;height:78px;margin:0 auto;border-radius:50%;background:rgba(255,255,255,.14);border:2px solid rgba(255,255,255,.5);display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800}
.head h1{margin:8px 0 4px;font-size:clamp(24px,6vw,34px);letter-spacing:.2px;line-height:1.15}
.head p{margin:3px auto;opacity:.94;font-size:14.5px;white-space:pre-line;max-width:560px}
.head .tag{display:inline-block;margin-top:10px;background:var(--amber);color:#231a00;font-weight:700;font-size:12.5px;padding:5px 12px;border-radius:99px}
/* category chips */
.chips{position:sticky;top:0;z-index:20;display:flex;gap:8px;overflow-x:auto;padding:12px 14px;background:rgba(246,244,238,.96);backdrop-filter:blur(6px);max-width:1060px;margin:0 auto;scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.chip{flex:0 0 auto;border:1.5px solid var(--brand);background:#fff;color:var(--brand-dark);border-radius:99px;padding:7px 16px;font-weight:700;font-size:14px;cursor:pointer;transition:background .15s,color .15s}
.chip.on{background:var(--brand);color:#fff}
/* grid + cards */
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;padding:6px 14px 18px;max-width:1060px;margin:0 auto}
@media(min-width:640px){.grid{grid-template-columns:repeat(3,1fr);gap:16px}}
@media(min-width:960px){.grid{grid-template-columns:repeat(4,1fr)}}
.p-card{background:#fff;border-radius:16px;overflow:hidden;border:1px solid var(--line);display:flex;flex-direction:column;box-shadow:0 1px 3px rgba(18,33,26,.05);transition:transform .15s,box-shadow .15s}
@media(hover:hover){.p-card:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(18,33,26,.12)}}
.p-view{display:block;width:100%;padding:0;border:0;background:none;cursor:pointer;text-align:left}
.p-card img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;background:#eceae2}
.noimg{width:100%;aspect-ratio:4/3;display:flex;flex-direction:column;gap:6px;align-items:center;justify-content:center;color:#fff;background:linear-gradient(150deg,var(--brand),var(--brand-dark));font-size:13px;font-weight:600}
.noimg svg{width:44px;height:44px;opacity:.9}
.p-body{padding:11px 12px 12px;display:flex;flex-direction:column;gap:2px;flex:1}
.p-title{display:block;padding:0;border:0;background:none;font-weight:700;font-size:15.5px;line-height:1.25;text-align:left;cursor:pointer;color:var(--ink)}
.p-cat{font-size:11.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--brand)}
.p-desc{font-size:13px;color:var(--mut);margin:5px 0 10px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.p-row{display:flex;justify-content:space-between;align-items:center;margin-top:auto;gap:8px}
.p-price{font-weight:800;font-size:16.5px}
.qty{display:flex;align-items:center;gap:7px}
.qbtn{width:32px;height:32px;border-radius:50%;border:1.5px solid var(--brand);background:#fff;color:var(--brand-dark);font-size:18px;font-weight:700;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.qbtn:active{background:var(--brand);color:#fff}
.qval{min-width:16px;text-align:center;font-weight:700}
.empty{grid-column:1/-1;padding:26px 10px;text-align:center;color:var(--mut)}
/* payment + footer */
.pay{max-width:1060px;margin:0 auto;padding:2px 18px 14px;color:var(--mut);font-size:14px;white-space:pre-line}
.foot{max-width:1060px;margin:0 auto;padding:6px 18px 26px;text-align:center;color:var(--mut);font-size:13px}
.foot b{color:var(--ink)}
.foot .powered{opacity:.75;font-size:12px}
/* basket bar */
.bar{position:sticky;bottom:0;z-index:30;background:#fff;border-top:1px solid var(--line);box-shadow:0 -4px 18px rgba(18,33,26,.08);padding:12px 14px calc(12px + env(safe-area-inset-bottom))}
.bar-in{max-width:1060px;margin:0 auto}
.bar input{width:100%;padding:11px 12px;border:1px solid #cfd4cf;border-radius:10px;margin-bottom:8px;font-size:15px;background:#fbfaf7}
.bar input:focus{outline:2px solid var(--brand);outline-offset:0;border-color:transparent}
.total{text-align:center;font-weight:700;margin:2px 0 9px;font-size:15px}
.total .count{background:var(--amber);color:#231a00;border-radius:99px;padding:1px 9px;font-size:13px;margin-left:4px}
.order{display:block;width:100%;background:var(--wa);color:#fff;border:0;padding:15px;border-radius:12px;font-size:17px;font-weight:800;cursor:pointer;box-shadow:0 4px 12px rgba(37,211,102,.35)}
.order:disabled{background:#b9c4bc;box-shadow:none}
.bar.flash .order{animation:flash .6s}
@keyframes flash{0%{transform:scale(1)}30%{transform:scale(1.03)}100%{transform:scale(1)}}
/* product view overlay */
.pv{position:fixed;inset:0;z-index:50;display:none}
.pv.open{display:block}
.pv-back{position:absolute;inset:0;background:rgba(10,20,15,.62);backdrop-filter:blur(2px)}
.pv-sheet{position:absolute;inset:auto 0 0 0;max-height:94dvh;overflow-y:auto;background:#fff;border-radius:20px 20px 0 0;animation:up .22s ease-out}
@keyframes up{from{transform:translateY(26px);opacity:.4}to{transform:none;opacity:1}}
.pv-media{position:relative;background:#eceae2}
.pv-media img{width:100%;max-height:48dvh;object-fit:cover;display:block}
.pv-media .noimg{aspect-ratio:16/10}
.pv-media .noimg svg{width:64px;height:64px}
.pv-close{position:absolute;top:12px;right:12px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.94);color:var(--ink);font-size:19px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);z-index:2}
.pv-body{padding:18px 18px 22px}
.pv-cat{display:inline-block;background:color-mix(in srgb,var(--brand) 12%,#fff);color:var(--brand-dark);font-size:12px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;padding:4px 10px;border-radius:99px}
.pv-title{font-size:23px;font-weight:800;line-height:1.2;margin:9px 0 4px}
.pv-price{font-size:21px;font-weight:800;color:var(--brand-dark);margin:2px 0 10px}
.pv-desc{font-size:15px;line-height:1.6;color:#37463d;white-space:pre-line;margin:0 0 18px}
.pv-actions{display:flex;flex-direction:column;gap:10px}
.pv-qtyrow{display:flex;align-items:center;justify-content:space-between;background:#f6f4ee;border:1px solid var(--line);border-radius:12px;padding:10px 14px}
.pv-qtyrow .lbl{font-weight:700}
.pv-qtyrow .qbtn{width:38px;height:38px;font-size:21px}
.pv-qtyrow .qval{font-size:17px;min-width:24px}
.pv-add{background:var(--brand);color:#fff;border:0;padding:14px;border-radius:12px;font-size:16px;font-weight:800;cursor:pointer}
.pv-order{background:var(--wa);color:#fff;border:0;padding:14px;border-radius:12px;font-size:16px;font-weight:800;cursor:pointer}
@media(min-width:760px){
  .pv{display:none;align-items:center;justify-content:center}
  .pv.open{display:flex}
  .pv-sheet{position:relative;inset:auto;width:min(880px,92vw);max-height:88dvh;border-radius:20px;display:grid;grid-template-columns:1fr 1fr;overflow:hidden}
  .pv-media img{height:100%;max-height:none}
  .pv-media .noimg{height:100%;aspect-ratio:auto}
  .pv-body{overflow-y:auto}
}
</style></head><body>
<header class="head">${store.logo_path ? `<img class="logo" src="/uploads/${esc(store.logo_path)}" alt="">` : `<div class="initial">${esc((store.name || 'S').trim().charAt(0).toUpperCase())}</div>`}
<h1>${esc(store.name)}</h1><p>Browse the catalogue, tap a product to see it up close, add what you like — then order on WhatsApp.</p>
${store.delivery_note ? `<p>${esc(store.delivery_note)}</p>` : ''}<span class="tag">Order on WhatsApp · No app needed</span></header>
${chips}
<main class="grid" id="grid">${cards || '<p class="empty">Nothing on the shelves just yet — pop back soon, new things are on the way.</p>'}</main>
${store.payment_instructions ? `<div class="pay"><b>How to pay:</b>\n${esc(store.payment_instructions)}</div>` : ''}
<footer class="foot"><b>${esc(store.name)}</b> · Your order goes straight to our WhatsApp<br><span class="powered">Shop powered by Snaplogue</span></footer>
<div class="bar" id="basketBar">
  <div class="bar-in">
  <input id="custName" placeholder="Your name" autocomplete="name">
  <input id="custAddr" placeholder="Where should it be delivered?" autocomplete="street-address">
  <div class="total" id="totalLine">Your basket's empty — tap + on anything you fancy</div>
  <button class="order" id="orderBtn" disabled>Order on WhatsApp</button>
  </div>
</div>
<div class="pv" id="pv" role="dialog" aria-modal="true" aria-label="Product details">
  <div class="pv-back" id="pvBack"></div>
  <div class="pv-sheet">
    <div class="pv-media" id="pvMedia"><button type="button" class="pv-close" id="pvClose" aria-label="Back to shop">✕</button></div>
    <div class="pv-body">
      <span class="pv-cat" id="pvCat"></span>
      <h2 class="pv-title" id="pvTitle"></h2>
      <div class="pv-price" id="pvPrice"></div>
      <p class="pv-desc" id="pvDesc"></p>
      <div class="pv-actions">
        <div class="pv-qtyrow"><span class="lbl">Quantity</span>
          <span class="qty"><button type="button" class="qbtn" id="pvMinus" aria-label="Remove one">−</button><span class="qval" id="pvQval">0</span><button type="button" class="qbtn" id="pvPlus" aria-label="Add one">+</button></span></div>
        <button type="button" class="pv-add" id="pvAdd">Add to basket</button>
        <button type="button" class="pv-order" id="pvOrder">Order on WhatsApp</button>
      </div>
    </div>
  </div>
</div>
<script>
var PRODUCTS=${productsJson};
var SYM=${JSON.stringify(CURRENCIES[store.currency] || store.currency)};
var SLUG=${JSON.stringify(store.slug)};
var byId={}; PRODUCTS.forEach(function(p){byId[p.id]=p;});
var basket={}; // id -> qty
function fmt(n){ return SYM+' '+(Number.isInteger(n)?n.toLocaleString('en-US'):n.toFixed(2)); }
function basketItems(){ return Object.keys(basket).map(function(id){ var p=byId[id]; return {title:p.title,price:p.price||0,qty:basket[id]}; }); }
function render(){
  document.querySelectorAll('.p-card').forEach(function(card){
    card.querySelector('.qval').textContent=basket[card.dataset.id]||0;
  });
  var items=basketItems();
  var total=items.reduce(function(a,i){return a+i.price*i.qty;},0);
  var count=items.reduce(function(a,i){return a+i.qty;},0);
  var line=document.getElementById('totalLine');
  line.innerHTML=items.length?('Total: '+fmt(total)+'<span class="count">'+count+' item'+(count>1?'s':'')+'</span>'):'Your basket\u2019s empty — tap + on anything you fancy';
  document.getElementById('orderBtn').disabled=!items.length;
  if(openId) document.getElementById('pvQval').textContent=basket[openId]||0;
}
function setQty(id,q){
  q=Math.max(0,q);
  if(q>0) basket[id]=q; else delete basket[id];
  render();
}
document.querySelectorAll('.p-card').forEach(function(card){
  var id=card.dataset.id;
  card.querySelector('[data-act="plus"]').addEventListener('click',function(){ setQty(id,(basket[id]||0)+1); });
  card.querySelector('[data-act="minus"]').addEventListener('click',function(){ setQty(id,(basket[id]||0)-1); });
});
/* category filter */
document.querySelectorAll('.chip').forEach(function(chip){
  chip.addEventListener('click',function(){
    document.querySelectorAll('.chip').forEach(function(c){c.classList.remove('on');});
    chip.classList.add('on');
    var f=chip.dataset.filter;
    document.querySelectorAll('.p-card').forEach(function(card){
      card.style.display=(!f||card.dataset.cat===f)?'':'none';
    });
  });
});
/* product view overlay */
var pv=document.getElementById('pv'), openId=null, pvPushed=false;
function openProduct(id){
  var p=byId[id]; if(!p) return; openId=id;
  var media=document.getElementById('pvMedia');
  media.querySelectorAll('img,.noimg').forEach(function(el){el.remove();});
  if(p.img){ var im=document.createElement('img'); im.src='/uploads/'+p.img; im.alt=p.title; media.appendChild(im); }
  else { var d=document.createElement('span'); d.className='noimg'; d.innerHTML=${JSON.stringify(BAG_SVG)}+'<span>No photo</span>'; media.appendChild(d); }
  var cat=document.getElementById('pvCat');
  cat.textContent=p.cat||''; cat.style.display=p.cat?'':'none';
  document.getElementById('pvTitle').textContent=p.title;
  document.getElementById('pvPrice').textContent=p.priceText;
  document.getElementById('pvDesc').textContent=p.desc||'Ask us on WhatsApp for the full details of this one.';
  document.getElementById('pvQval').textContent=basket[id]||0;
  pv.classList.add('open'); document.body.style.overflow='hidden';
  try{ history.pushState({pv:id},''); pvPushed=true; }catch(e){}
}
function closeProduct(fromPop){
  pv.classList.remove('open'); document.body.style.overflow=''; openId=null;
  if(pvPushed&&!fromPop){ pvPushed=false; try{ history.back(); }catch(e){} }
  else pvPushed=false;
}
document.querySelectorAll('[data-view]').forEach(function(el){
  el.addEventListener('click',function(){ openProduct(el.dataset.view); });
});
document.getElementById('pvClose').addEventListener('click',function(){ closeProduct(false); });
document.getElementById('pvBack').addEventListener('click',function(){ closeProduct(false); });
document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&openId) closeProduct(false); });
window.addEventListener('popstate',function(){ if(openId) closeProduct(true); });
document.getElementById('pvPlus').addEventListener('click',function(){ if(openId) setQty(openId,(basket[openId]||0)+1); });
document.getElementById('pvMinus').addEventListener('click',function(){ if(openId) setQty(openId,(basket[openId]||0)-1); });
document.getElementById('pvAdd').addEventListener('click',function(){
  if(!openId) return;
  if(!basket[openId]) setQty(openId,1);
  closeProduct(false);
  var bar=document.getElementById('basketBar');
  bar.scrollIntoView({behavior:'smooth',block:'end'});
  bar.classList.remove('flash'); void bar.offsetWidth; bar.classList.add('flash');
});
document.getElementById('pvOrder').addEventListener('click',function(){
  if(openId&&!basket[openId]) setQty(openId,1);
  closeProduct(false);
  submitOrder();
});
function submitOrder(){
  var items=basketItems(); if(!items.length) return;
  var total=items.reduce(function(a,i){return a+i.price*i.qty;},0);
  var name=document.getElementById('custName').value.trim(), addr=document.getElementById('custAddr').value.trim();
  fetch('/api/order-tap',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({slug:SLUG,items:items,total:total,customerName:name,customerAddress:addr})})
    .then(function(r){return r.json();}).then(function(d){ if(d.url) window.location.href=d.url; });
}
document.getElementById('orderBtn').addEventListener('click',submitOrder);
render();
</script></body></html>`;
}
