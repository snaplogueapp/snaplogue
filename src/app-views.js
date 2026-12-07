// Seller-side pages (dashboard, wizard, products, share kit, admin) + the
// public storefront. Storefront is mobile-first: cheap phones are the device.
import { esc, page, PROMISE, CREDIT_LINE } from './views.js';
import { TIERS, CURRENCIES, money } from './config.js';

const dashNav = (user) => `<p style="color:var(--mut);font-size:14px">Signed in as <b>${esc(user.email)}</b> · Plan: <b>${user.tier ? TIERS[user.tier].name + ' — $' + TIERS[user.tier].price + ' one-time' : 'none'}</b></p>`;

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
    <h4 style="margin:14px 0 4px">Recent WhatsApp orders (taps)</h4>
    ${taps.length ? `<ul style="padding-left:18px;color:var(--mut)">${taps.slice(0, 8).map((o) => `<li>${esc(new Date(o.created_at).toLocaleString())} — ${esc(o.customer_name || 'Customer')} — <b>${money(s.currency, o.total)}</b> (${JSON.parse(o.items).length} items)</li>`).join('')}</ul>` : '<p style="color:var(--mut)">No orders yet. Share your shop link to get the first one.</p>'}
    </div>`;
  }).join('');
  const body = `
  <h2 style="margin:26px 0 4px">Your dashboard</h2>${dashNav(user)}
  <div class="card" style="margin:14px 0">
    <h3 style="margin-top:0">AI writes this month: ${usage.used} of ${t.aiCredits} used</h3>
    <div style="background:#eee;border-radius:99px;height:12px;overflow:hidden"><div style="background:var(--green);height:12px;width:${Math.min(100, Math.round(usage.used / t.aiCredits * 100))}%"></div></div>
    <p style="color:var(--mut);margin-top:8px">${esc(CREDIT_LINE)} Ran out? You can still add products by typing them yourself — your shop never closes.</p>
  </div>
  ${stores.length < t.stores ? `<p><a class="btn" href="/stores/new">+ Create a shop</a></p>` : ''}
  <div class="grid">${storeCards || '<div class="card"><h3>No shop yet</h3><p>Create your first shop — it takes about 2 minutes.</p></div>'}</div>
  <div class="card" style="margin-top:18px"><h3 style="margin-top:0">Tell us what to fix</h3>
    <p style="color:var(--mut)">Your feedback decides what we build next — and we ship fixes fast.</p>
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
  <p style="color:var(--mut)">Two minutes. You can change everything later.</p>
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
  ? `<div class="note" style="margin:14px 0"><b>Your catalogue looks full — ${count} products.</b> Now grab your link and put it everywhere: <a class="btn small" href="/stores/${store.id}/share">Get your share kit (link + QR + bio text)</a></div>`
  : `<div class="card" style="margin:14px 0"><b>${count} of 5 products</b> — add ${5 - count} more and your catalogue looks full, then grab your link.
     <div style="background:#eee;border-radius:99px;height:10px;overflow:hidden;margin-top:8px"><div style="background:var(--green);height:10px;width:${count * 20}%"></div></div></div>`;

// REA blueprint order 4: an empty shop is never a dead end — names + prices
// now (photos later), or a one-click demo product the seller deletes whenever.
const emptyShopCard = (store) => `<div class="card"><h3 style="margin-top:0">Your shop is live — it just needs its first product</h3>
  <p style="color:var(--mut)">No photos handy? Start with <b>names + prices</b> — type them in the add-product form and add photos later. Or see your shop working right now:</p>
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
  <p style="color:var(--mut);font-size:14px">Your data is yours: export your product list or order log any time, in one click.</p>
  <div style="display:grid;gap:12px;margin-top:14px">${rows || emptyShopCard(store)}</div>`;
  return page('Products', body, { user });
}

export function productFormPage(user, store, { creditsLeft, demoAi = false, productCount = 0 }) {
  const sym = CURRENCIES[store.currency] || store.currency;
  const body = `<h2 style="margin:26px 0 4px">Add a product to ${esc(store.name)}</h2>${dashNav(user)}
  ${progressStrip(store, productCount)}
  ${productCount === 0 ? '<p class="note">Your first product can be live in about a minute: one photo, a quick check of the words, publish. No photos handy? Type names + prices below and add photos later — or use the demo product on your products page to see the shop working first.</p>' : ''}
  ${demoAi ? '<p class="err"><b>Demo AI mode:</b> no Gemini API key is connected, so the writer returns sample wording. Connect a key and the same button calls the real Gemini vision API on your photos.</p>' : ''}
  <div class="prodwrap">
  <div>
  <div class="card" style="margin-bottom:18px">
    <h3 style="margin-top:0">✨ The fast way — photos do the work</h3>
    <p style="color:var(--mut)">Upload 1–3 photos. AI writes the title, description and category. You check, set the price, publish.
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
  <p style="color:var(--mut);font-size:14px">No photos? Just type the title and details yourself — manual products are always free and unlimited by credits.</p>
  </div>
  <aside class="pv">
    <p style="font-weight:700;margin:0 0 8px">Live preview — your shop, as customers see it</p>
    <div class="pv-card">
      <img id="pvImg" alt="Product photo preview" style="display:none">
      <div class="pv-noimg" id="pvNoimg">Your photo appears here</div>
      <div class="pv-body">
        <div class="pv-title" id="pvTitle">Your product title</div>
        <div class="pv-cat" id="pvCat"></div>
        <p class="pv-desc" id="pvDesc">The words the AI writes — or that you type — appear here as you work.</p>
        <div class="pv-price" id="pvPrice">${esc(sym)} 0</div>
      </div>
    </div>
    <p style="color:var(--mut);font-size:13px">Watching it appear is the point: this card is your shop page, filling up in real time.</p>
  </aside>
  </div>
  <script>
  const uploaded=[];
  const SYM=${JSON.stringify(sym)};
  const pvT=document.getElementById('pvTitle'),pvC=document.getElementById('pvCat'),pvD=document.getElementById('pvDesc'),pvP=document.getElementById('pvPrice'),pvImg=document.getElementById('pvImg'),pvNo=document.getElementById('pvNoimg');
  function updPv(){
    pvT.textContent=document.getElementById('fTitle').value||'Your product title';
    pvC.textContent=document.getElementById('fCat').value||'';
    pvD.textContent=document.getElementById('fDesc').value||'The words the AI writes — or that you type — appear here as you work.';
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
    if(!files.length){msg.textContent='Choose at least one photo first.';return;}
    msg.textContent='Uploading photos…';
    const images=[];
    for(const f of files){const data=await fileToB64(f);
      const up=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,mime:f.type})});
      const uj=await up.json(); if(uj.key){uploaded.push(uj.key);} images.push({data,mime:f.type});}
    document.getElementById('imagesJson').value=JSON.stringify(uploaded);
    msg.textContent='AI is writing your product…';
    const res=await fetch('/api/ai-draft',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({images,language:document.getElementById('aiLang').value,hint:document.getElementById('aiHint').value})});
    const d=await res.json();
    if(!res.ok){msg.textContent=d.error||'Something went wrong.';return;}
    document.getElementById('fTitle').value=d.draft.title||'';
    document.getElementById('fDesc').value=d.draft.description||'';
    document.getElementById('fCat').value=d.draft.category||'';
    if(d.draft.suggestedPrice) document.getElementById('fPrice').value=d.draft.suggestedPrice;
    document.getElementById('aiGen').value='1';
    updPv();
    msg.textContent='Done ('+(d.source==='gemini'?'live Gemini AI':'DEMO writer — sample wording, no API key connected')+'). Check the words, set your price, and save. Credits left: '+d.creditsLeft;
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
      <p style="color:var(--mut)">Put it in your Instagram bio, WhatsApp status and groups. Every order from it lands in your WhatsApp.</p></div>
    <div class="card" style="text-align:center"><h3>QR code</h3><img src="/qr/${esc(store.slug)}.svg" alt="QR code for your shop" style="width:200px;height:200px">
      <p style="color:var(--mut)">Print it for your shop counter or parcel slips. (Right-click / long-press to save.)</p></div>
    <div class="card"><h3>Ready-made bio text</h3><pre style="white-space:pre-wrap;background:#f4f1ea;padding:12px;border-radius:10px">${esc(bio)}</pre>
      <p style="color:var(--mut)">Copy, paste into your bio, done.</p></div>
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
    ${feedback.map((f) => `<p style="border-top:1px solid var(--line);padding-top:8px"><b>${esc(f.email || 'user')}</b> <span style="color:var(--mut)">${esc(f.created_at.slice(0, 16).replace('T', ' '))}</span><br>${esc(f.message)}</p>`).join('') || '<p style="color:var(--mut)">None yet.</p>'}</div>`;
  return page('Admin', body, { user });
}

// ---------------- public storefront ----------------
export function storefrontPage(store, products) {
  const cards = products.map((p) => {
    const img = JSON.parse(p.images || '[]')[0];
    return `<div class="p-card" data-id="${p.id}" data-title="${esc(p.title)}" data-price="${p.price ?? ''}">
      ${img ? `<img src="/uploads/${esc(img)}" alt="${esc(p.title)}" loading="lazy">` : '<div class="noimg">No photo</div>'}
      <div class="p-body"><div class="p-title">${esc(p.title)}</div>
      ${p.category ? `<div class="p-cat">${esc(p.category)}</div>` : ''}
      <p class="p-desc">${esc(p.description || '')}</p>
      <div class="p-row"><span class="p-price">${p.price != null ? money(store.currency, p.price) : 'Ask for price'}</span>
      <span class="qty"><button type="button" class="qbtn minus" aria-label="Remove one ${esc(p.title)}">−</button><span class="qval" aria-live="polite">0</span><button type="button" class="qbtn plus" aria-label="Add one ${esc(p.title)}">+</button></span></div></div></div>`;
  }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(store.name)} — order on WhatsApp</title>
<style>
:root{--brand:${esc(store.color || '#0e7a3d')}}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f7f5f0;color:#12211a}
.head{background:var(--brand);color:#fff;padding:22px 16px;text-align:center}
.head h1{margin:4px 0;font-size:26px}.head p{margin:2px 0;opacity:.92;font-size:14px;white-space:pre-line}
.logo{width:72px;height:72px;border-radius:50%;object-fit:cover;background:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;padding:14px;max-width:900px;margin:0 auto}
.p-card{background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e5e0d5}
.p-card img{width:100%;height:150px;object-fit:cover;display:block}.noimg{height:150px;display:flex;align-items:center;justify-content:center;color:#999;background:#eee}
.p-body{padding:10px 12px}.p-title{font-weight:700}.p-cat{font-size:12px;color:#0e7a3d}.p-desc{font-size:13px;color:#5a6b62;margin:6px 0}
.p-row{display:flex;justify-content:space-between;align-items:center}.p-price{font-weight:800}
.qty{display:flex;align-items:center;gap:8px}.qbtn{width:30px;height:30px;border-radius:50%;border:1px solid #ccc;background:#fff;font-size:17px;cursor:pointer}
.bar{position:sticky;bottom:0;background:#fff;border-top:1px solid #e5e0d5;padding:12px 14px;max-width:900px;margin:0 auto}
.bar input{width:100%;padding:10px;border:1px solid #cfd4cf;border-radius:9px;margin-bottom:8px;font-size:15px}
.order{display:block;width:100%;background:#25D366;color:#fff;border:0;padding:15px;border-radius:11px;font-size:17px;font-weight:800;cursor:pointer}
.order:disabled{background:#b9c4bc}
.total{text-align:center;font-weight:700;margin-bottom:8px}
.pay{max-width:900px;margin:0 auto;padding:4px 16px 20px;color:#5a6b62;font-size:14px;white-space:pre-line}
</style></head><body>
<div class="head">${store.logo_path ? `<img class="logo" src="/uploads/${esc(store.logo_path)}" alt="">` : ''}
<h1>${esc(store.name)}</h1><p>Tap + to add items, then order on WhatsApp 👇</p>
${store.delivery_note ? `<p>${esc(store.delivery_note)}</p>` : ''}</div>
<div class="grid">${cards || '<p style="padding:20px">No products yet — check back soon.</p>'}</div>
${store.payment_instructions ? `<div class="pay"><b>How to pay:</b>\n${esc(store.payment_instructions)}</div>` : ''}
<div class="bar">
  <input id="custName" placeholder="Your name (for the order)">
  <input id="custAddr" placeholder="Delivery address">
  <div class="total" id="totalLine">Basket is empty</div>
  <button class="order" id="orderBtn" disabled>Order on WhatsApp</button>
</div>
<script>
const CUR=${JSON.stringify(store.currency)}, SYM=${JSON.stringify(CURRENCIES[store.currency] || store.currency)};
const basket={};
document.querySelectorAll('.p-card').forEach(card=>{
  const id=card.dataset.id; let q=0; const val=card.querySelector('.qval');
  card.querySelector('.plus').onclick=()=>{q++;val.textContent=q;sync();};
  card.querySelector('.minus').onclick=()=>{q=Math.max(0,q-1);val.textContent=q;sync();};
  function sync(){ if(q>0) basket[id]={title:card.dataset.title,price:parseFloat(card.dataset.price||'0'),qty:q}; else delete basket[id]; render(); }
});
function render(){
  const items=Object.values(basket); const total=items.reduce((a,i)=>a+i.price*i.qty,0);
  document.getElementById('totalLine').textContent=items.length?('Total: '+SYM+' '+total.toLocaleString()+' · '+items.reduce((a,i)=>a+i.qty,0)+' item(s)'):'Basket is empty';
  document.getElementById('orderBtn').disabled=!items.length;
}
document.getElementById('orderBtn').onclick=async ()=>{
  const items=Object.values(basket); const total=items.reduce((a,i)=>a+i.price*i.qty,0);
  const name=document.getElementById('custName').value.trim(), addr=document.getElementById('custAddr').value.trim();
  const res=await fetch('/api/order-tap',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({slug:${JSON.stringify(store.slug)},items,total,customerName:name,customerAddress:addr})});
  const d=await res.json(); if(d.url) window.location.href=d.url;
};
</script></body></html>`;
}
