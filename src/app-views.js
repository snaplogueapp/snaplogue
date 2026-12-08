// Seller-side pages (dashboard, shop setup, products, share kit, admin) +
// the public storefront.
// Markup: designer deliverable (snippets S4–S8, S11, S12, S14).
// Wording: copy deck §4–§5, verbatim where it covers a screen.
// Styles: /assets/app.css (app pages) and /assets/storefront.css
// (storefront) — the storefront hooks .p-card / data-title / data-price /
// .p-desc / .p-cat are a hard contract for the demo photo tooling.
import { esc, page } from './views.js';
import { TIERS, CURRENCIES, money } from './config.js';

const WHOP_STORE = 'https://whop.com/wedding-sheet-co/';

const dashNav = (user) => `<p class="small mut">You are signed in as <b>${esc(user.email)}</b> · Your plan: <b>${user.tier ? `${TIERS[user.tier].name} — $${TIERS[user.tier].price}, paid once` : 'none yet'}</b></p>`;

const meter = (used, total, label) => `<div class="meter"><div class="m-track"><div class="m-fill" style="width:${total ? Math.min(100, Math.round(used / total * 100)) : 0}%"></div></div><div class="m-label"><b>${used} of ${total}</b> ${esc(label)}</div></div>`;

// ---------------- dashboard ----------------
export function dashboardPage(user, stores, usage, tapsByStore, countsByStore = {}) {
  const t = TIERS[user.tier];
  let next = '';
  if (!stores.length) {
    next = `<div class="empty-state">
      <div class="es-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8h14l-1.2 12.1a1.8 1.8 0 0 1-1.8 1.9H8a1.8 1.8 0 0 1-1.8-1.9L5 8Z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/></svg></div>
      <h3>No shop yet</h3>
      <p>Your first shop takes a few minutes to set up. Then you can add your first product.</p>
      <a class="btn" href="/stores/new">+ Create a shop</a>
    </div>`;
  } else {
    const s = stores[0];
    const n = countsByStore[s.id] || 0;
    if (n === 0) {
      next = `<div class="nextstep"><h3>Your shop needs its first product</h3>
      <p>${esc(s.name)} is live, but its shelves are empty. Add one product from a photo and your shop starts working.</p>
      ${meter(0, 5, 'products — a full-looking shop')}
      <a class="btn" href="/stores/${s.id}/products/new" style="margin-top:14px">+ Add your first product</a></div>`;
    } else if (n < 5) {
      next = `<div class="nextstep"><h3>Your catalogue is filling up</h3>
      <p><b>${n} of 5 products.</b> Add ${5 - n} more and your catalogue looks full — then it is time to share it.</p>
      ${meter(n, 5, 'products — a full-looking shop')}
      <a class="btn" href="/stores/${s.id}/products/new" style="margin-top:14px">+ Add product</a></div>`;
    } else {
      next = `<div class="nextstep"><h3>Your catalogue looks full (${n} products)</h3>
      <p><b>Your catalogue looks full (${n} products).</b> Now share it.</p>
      <a class="btn" href="/stores/${s.id}/share" style="margin-top:14px">Get your share kit (link + QR code + bio text)</a></div>`;
    }
  }
  const storeCards = stores.map((s) => {
    const taps = tapsByStore[s.id] || [];
    return `<div class="card shopcard">
    <h3>${esc(s.name)}</h3>
    <p class="small mut" style="margin:0 0 2px">Your shop link:</p>
    <a class="sc-link" href="/s/${esc(s.slug)}" target="_blank">/s/${esc(s.slug)} ⧉</a>
    <div class="sc-meta"><span><b>${countsByStore[s.id] || 0}</b> products</span><span><b>${taps.length}</b> orders</span></div>
    <div class="sc-actions">
      <a class="btn small" href="/stores/${s.id}/products/new">+ Add product</a>
      <span class="linkrow">
        <a class="btn text" href="/stores/${s.id}/products">Products</a>
        <a class="btn text" href="/stores/${s.id}/share">Share kit</a>
        <a class="btn text" href="/stores/${s.id}/edit">Settings</a>
      </span>
    </div>
    <h4 style="margin:16px 0 4px">Latest orders from WhatsApp</h4>
    ${taps.length ? taps.slice(0, 8).map((o) => `<div class="orderrow"><span class="o-when">${esc(new Date(o.created_at).toLocaleString())}</span><span>${esc(o.customer_name || 'Customer')} · ${JSON.parse(o.items).length} items</span><span class="o-total">${money(s.currency, o.total)}</span></div>`).join('') : '<p class="mut">No orders yet. Share your shop link — when the first order comes in, it will arrive in your WhatsApp and appear here.</p>'}
    </div>`;
  }).join('');
  const body = `<div class="wrap">
  <h2 style="margin:26px 0 4px">Your dashboard</h2>${dashNav(user)}
  <div style="margin:14px 0">${next}</div>
  <div class="card" style="margin:14px 0">
    <h3 style="margin-top:0">AI-written products this month: ${usage.used} of ${t.aiCredits} used</h3>
    ${meter(usage.used, t.aiCredits, 'AI-written products used this month')}
    <p class="mut" style="margin-top:8px">Your plan includes ${t.aiCredits} AI-written products each month. Used them all? You can still add products by typing them yourself — your shop never closes, and you never pay again.</p>
  </div>
  ${stores.length && stores.length < t.stores ? `<p><a class="btn" href="/stores/new">+ Create a shop</a></p>` : ''}
  <div class="grid">${storeCards}</div>
  <details class="card" style="margin-top:18px"><summary><b>Tell us what to fix</b></summary>
    <h3 style="margin-top:10px">Something not working, or something missing?</h3>
    <p class="mut">Tell us. What sellers ask for is what gets built next.</p>
    <form method="post" action="/feedback"><div class="field"><textarea name="message" rows="3" required placeholder="What would make Snaplogue better for your shop?"></textarea></div>
    <button class="btn small">Send feedback</button></form>
  </details>
  </div>`;
  return page('Your dashboard — Snaplogue', body, user);
}

// ---------------- shop setup / settings ----------------
// The create wizard is exactly 4 answers (shop name, WhatsApp number,
// currency, payment instructions picked from templates). Logo, colour and
// delivery note are Settings — optional, skippable, later.
const PAY_TEMPLATES = ['Bank transfer: ', 'Card payment: ', 'Cash on delivery', 'JazzCash: ', 'Easypaisa: ', 'PayPal: '];
const SWATCHES = ['#009555', '#005630', '#eda22e', '#b3352c', '#1d4ed8', '#7c3aed'];

const payChipsJs = `
  const ta=document.getElementById('payText');
  const chips=[...document.querySelectorAll('#payChips .chip')];
  function syncChips(){const lines=ta.value.split('\\n').map(s=>s.trim());chips.forEach(ch=>{const base=ch.dataset.line.trim();ch.classList.toggle('on',lines.some(l=>l===base||l.startsWith(base.replace(/:$/,'')+':')));});}
  chips.forEach(ch=>ch.addEventListener('click',()=>{const line=ch.dataset.line;const lines=ta.value.split('\\n').filter(s=>s.trim());
    const base=line.trim().replace(/:$/,'');const idx=lines.findIndex(l=>l.trim()===line.trim()||l.startsWith(base+':'));
    if(idx>=0)lines.splice(idx,1);else lines.push(line);ta.value=lines.join('\\n');syncChips();}));
  syncChips();`;

const logoJs = `
  const lf=document.getElementById('logoFile');
  if(lf) lf.addEventListener('change',()=>{const file=lf.files[0];if(!file)return;const r=new FileReader();
    r.onload=()=>{document.getElementById('logoData').value=r.result.split(',')[1];document.getElementById('logoMime').value=file.type;
      const im=document.getElementById('logoNow'); if(im){im.src=r.result; im.style.display='';} const ini=document.getElementById('logoInitial'); if(ini) ini.style.display='none';};r.readAsDataURL(file);});
  document.querySelectorAll('.swatch').forEach(sw=>sw.addEventListener('click',()=>{document.getElementById('colorInput').value=sw.dataset.color;}));`;

export function storeFormPage(user, store = null, error = '') {
  if (!store) {
    const defaults = 'Bank transfer: \nCard payment: \nCash on delivery';
    const body = `<div class="wrap"><div class="formbox" style="max-width:560px">
  <h2 style="margin-top:0">Set up your shop</h2>
  <p class="mut">Four short answers. Then you add your first product. Your logo, colours and delivery note can wait — they live in Settings, and you can change everything later.</p>
  ${error ? `<div class="alert err">${esc(error)}</div>` : ''}
  <form method="post" action="/stores/new" id="storeForm">
    <div class="field"><label for="sf-name"><span class="qnum">1</span> Shop name</label><input id="sf-name" name="name" required placeholder="e.g. Marigold Lane" autocomplete="off"></div>
    <div class="field"><label for="sf-wa"><span class="qnum">2</span> WhatsApp number (with country code — your orders arrive here)</label>
    <input id="sf-wa" name="whatsapp" required placeholder="447700900123" inputmode="numeric">
    <p class="note">Your WhatsApp stays exactly as it is. Nothing to delete, nothing to verify.</p></div>
    <div class="field"><label for="sf-cur"><span class="qnum">3</span> Currency</label><select id="sf-cur" name="currency">${Object.keys(CURRENCIES).map((c) => `<option ${c === 'GBP' ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div class="field"><label><span class="qnum">4</span> How customers pay you (shown on your shop page — tap to add)</label>
    <div id="payChips">${PAY_TEMPLATES.map((tp) => `<button type="button" class="chip" data-line="${esc(tp)}">${esc(tp.replace(/: $/, ''))}</button>`).join('')}</div>
    <textarea name="payment_instructions" id="payText" rows="4">${esc(defaults)}</textarea></div>
    <div class="actionbar"><button class="btn block">Create my shop — next, add your first product</button></div>
  </form></div></div>
  <script>${payChipsJs}</script>`;
    return page('Set up your shop — Snaplogue', body, user);
  }
  const s = store;
  const body = `<div class="wrap"><div class="formbox" style="max-width:560px">
  <h2 style="margin-top:0">Shop settings</h2>
  <p class="mut">Change anything here at any time. Nothing is permanent.</p>
  ${error ? `<div class="alert err">${esc(error)}</div>` : ''}
  <form method="post" action="/stores/${s.id}/edit" id="storeForm">
    <div class="field"><label for="sf-name">Shop name</label><input id="sf-name" name="name" required value="${esc(s.name)}"></div>
    <div class="field"><label for="sf-wa">WhatsApp number (with country code — your orders arrive here)</label>
    <input id="sf-wa" name="whatsapp" required value="${esc(s.whatsapp)}" inputmode="numeric"></div>
    <div class="field"><label for="sf-cur">Currency</label><select id="sf-cur" name="currency">${Object.keys(CURRENCIES).map((c) => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div class="field"><label>How customers pay you (shown on your shop page — tap to add)</label>
    <div id="payChips">${PAY_TEMPLATES.map((tp) => `<button type="button" class="chip" data-line="${esc(tp)}">${esc(tp.replace(/: $/, ''))}</button>`).join('')}</div>
    <textarea name="payment_instructions" id="payText" rows="4">${esc(s.payment_instructions)}</textarea></div>
    <div class="field"><label for="sf-del">Delivery note (optional)</label><input id="sf-del" name="delivery_note" value="${esc(s.delivery_note)}" placeholder="e.g. Delivery in 2–3 days"></div>
    <div class="field"><label>Brand colour</label>
    <div class="swatches">${SWATCHES.map((c) => `<button type="button" class="swatch" data-color="${c}" style="background:${c}" aria-label="Use colour ${c}"></button>`).join('')}
    <input type="color" id="colorInput" name="color" value="${esc(s.color || '#009555')}"></div></div>
    <div class="field"><label>Logo (optional — one image)</label>
    <label class="dropzone" style="min-height:96px">
      ${s.logo_path ? `<img id="logoNow" src="/uploads/${esc(s.logo_path)}" alt="" style="width:52px;height:52px;border-radius:50%;object-fit:cover">` : `<img id="logoNow" alt="" style="width:52px;height:52px;border-radius:50%;object-fit:cover;display:none"><span class="hp-initial" id="logoInitial">${esc((s.name || 'S').trim().charAt(0).toUpperCase())}</span>`}
      Tap to change logo
      <input type="file" id="logoFile" accept="image/*">
    </label></div>
    <input type="hidden" name="logo_data" id="logoData"><input type="hidden" name="logo_mime" id="logoMime">
    <div class="actionbar"><button class="btn block">Save settings</button></div>
  </form></div></div>
  <script>${payChipsJs}${logoJs}</script>`;
  return page('Shop settings — Snaplogue', body, user);
}

// ---------------- products ----------------
// Progress strip toward a full-looking catalogue (5 products); at 5 the
// share kit surfaces. Copy deck §4 wording.
export const progressStrip = (store, count) => count >= 5
  ? `<div class="nextstep" style="margin:14px 0"><h3>Your catalogue looks full (${count} products)</h3><p>Now share it.</p><a class="btn" href="/stores/${store.id}/share">Get your share kit (link + QR code + bio text)</a></div>`
  : `<div class="card" style="margin:14px 0"><p style="margin:0 0 8px"><b>${count} of 5 products.</b> Add ${5 - count} more and your catalogue looks full — then it is time to share it.</p>${meter(count, 5, 'products — a full-looking shop')}</div>`;

// An empty shop is never a dead end — names + prices now (photos later),
// or a one-click sample product the seller deletes whenever.
const emptyShopCard = (store) => `<div class="empty-state">
  <div class="es-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8h14l-1.2 12.1a1.8 1.8 0 0 1-1.8 1.9H8a1.8 1.8 0 0 1-1.8-1.9L5 8Z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/></svg></div>
  <h3>Your shop is live — it just needs its first product</h3>
  <p>No photos handy? Start with names and prices in the add-product form, and add photos whenever you are ready. Or see the shop working first:</p>
  <p><a class="btn" href="/stores/${store.id}/products/new">+ Add product</a></p>
  <form method="post" action="/stores/${store.id}/demo-product"><button class="btn ghost">Add a sample product (delete it whenever you like)</button></form>
</div>`;

export function productListPage(user, store, products) {
  const rows = products.map((p) => {
    const img = JSON.parse(p.images || '[]')[0];
    return `<div class="prodrow">
    ${img ? `<img src="/uploads/${esc(img)}" alt="">` : `<span class="noimg-tile">${esc((p.title || 'P').trim().charAt(0).toUpperCase())}</span>`}
    <div class="pr-main">
      <div class="pr-title">${esc(p.title)}${p.ai_generated ? ' <span class="small" style="color:var(--brand)">AI-written</span>' : ''}</div>
      <div class="pr-meta">${esc(p.category || '')}${p.category ? ' · ' : ''}${p.price != null ? money(store.currency, p.price) : 'No price set'} <span class="status-pill${p.status === 'published' ? '' : ' draft'}">${p.status === 'published' ? 'Published' : 'Draft'}</span></div>
    </div>
    <form method="post" action="/products/${p.id}/toggle"><label class="switch"><input type="checkbox" name="on" ${p.status === 'published' ? 'checked' : ''} onchange="this.form.submit()" aria-label="${p.status === 'published' ? 'Unpublish' : 'Publish'} ${esc(p.title)}"><span class="tr"></span></label></form>
    <button class="iconbtn" type="button" data-del="${p.id}" aria-label="Delete ${esc(p.title)}">···</button>
    </div>`;
  }).join('');
  const body = `<div class="wrap">
  <p style="margin-top:22px"><a class="backlink" href="/dashboard">← Back to dashboard</a></p>
  <h2 style="margin:6px 0 4px">${esc(store.name)} — products</h2>${dashNav(user)}
  ${progressStrip(store, products.length)}
  <p><a class="btn" href="/stores/${store.id}/products/new">+ Add product</a>
  <a class="btn ghost" href="/dashboard">Back to dashboard</a></p>
  <p class="small mut">Your data is yours. Download your product list or your order log whenever you like, in one click.<br>
  <a href="/stores/${store.id}/export/products.csv">Download products (CSV)</a> · <a href="/stores/${store.id}/export/orders.csv">Download orders (CSV)</a></p>
  <div style="display:grid;gap:10px;margin-top:14px">${rows || emptyShopCard(store)}</div>
  </div>
  <div class="sheet-veil" id="delVeil"></div>
  <div class="sheet" id="delSheet" role="dialog" aria-modal="true">
    <div class="grab"></div>
    <h3>Delete this product?</h3>
    <p class="mut">This cannot be undone.</p>
    <form method="post" id="delForm" action=""><button class="btn block" style="background:var(--danger)">Yes, delete it</button></form>
    <button class="btn ghost block" type="button" id="delKeep" style="margin-top:8px">Keep it</button>
  </div>
  <script>
  var veil=document.getElementById('delVeil'),sheet=document.getElementById('delSheet'),form=document.getElementById('delForm');
  function closeSheet(){veil.classList.remove('open');sheet.classList.remove('open');}
  document.querySelectorAll('[data-del]').forEach(function(b){b.addEventListener('click',function(){
    form.action='/products/'+b.dataset.del+'/delete';veil.classList.add('open');sheet.classList.add('open');});});
  veil.addEventListener('click',closeSheet);
  document.getElementById('delKeep').addEventListener('click',closeSheet);
  </script>`;
  return page('Products — Snaplogue', body, user);
}

export function productFormPage(user, store, { creditsLeft, demoAi = false, productCount = 0 }) {
  const sym = CURRENCIES[store.currency] || store.currency;
  const body = `<div class="wrap">
  <p style="margin-top:22px"><a class="backlink" href="/stores/${store.id}/products">← Back to products</a></p>
  <h2 style="margin:6px 0 4px">Add a product to ${esc(store.name)}</h2>${dashNav(user)}
  ${progressStrip(store, productCount)}
  ${productCount === 0 ? '<p class="note">Your first product can be live in minutes: add a photo, check the words the AI writes, set your price, publish. No photo yet? Type the name and price below and add the photo later.</p>' : ''}
  ${demoAi ? '<div class="alert err">AI writing is not available right now. You can still add this product by typing it in below — typed products are always free.</div>' : ''}
  <div class="prodwrap">
  <div>
  <div class="card" style="margin-bottom:18px">
    <h3 style="margin-top:0">The fast way — start from a photo</h3>
    <p class="mut">Add 1–3 photos. The AI writes the title, description and category for you. Read it, change anything you like, set your price, publish.</p>
    <p class="small mut"><b>${creditsLeft} AI writes left this month.</b> Every plan includes a monthly allowance of AI-written products. Typing products yourself is always free and never uses your allowance.</p>
    <label class="dropzone">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>
      Tap to add photos
      <input type="file" id="aiFiles" accept="image/*" multiple>
    </label>
    <div class="thumbs" id="aiThumbs"></div>
    <div class="field" style="margin-top:14px"><label for="aiLang">Language for the writing</label>
      <select id="aiLang"><option value="en" selected>English</option><option value="es">Spanish</option><option value="ur">Urdu</option><option value="roman">Roman Urdu</option></select></div>
    <div class="field"><label for="aiHint">Anything the AI should know? (optional)</label>
      <input id="aiHint" placeholder="e.g. pure cotton, sizes S–L"></div>
    <button class="btn block" id="aiBtn" type="button">Write my product with AI</button>
    <p id="aiMsg" class="small mut" style="margin:10px 0 0"></p>
  </div>
  <form method="post" action="/stores/${store.id}/products" id="pForm" class="card">
    <input type="hidden" name="images_json" id="imagesJson" value="[]">
    <input type="hidden" name="ai_generated" id="aiGen" value="0">
    <div class="field"><label for="fTitle">Title</label><input name="title" id="fTitle" required placeholder="Product title"></div>
    <div class="field"><label for="fDesc">Description</label><textarea name="description" id="fDesc" rows="4"></textarea></div>
    <div class="field"><label for="fCat">Category</label><input name="category" id="fCat" placeholder="e.g. Women / Kurtis"></div>
    <div class="field"><label for="fPrice">Price (${esc(store.currency)})</label><input name="price" id="fPrice" type="number" step="0.01" min="0" placeholder="0"></div>
    <div class="field"><label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="publish" checked style="width:auto;margin:0"> Publish now (customers can see it on my shop)</label></div>
    <div class="actionbar"><button class="btn block">Save product</button></div>
  </form>
  <p class="small mut">No photos? Type the product in yourself — products you write by hand are always free and never use your AI allowance.</p>
  </div>
  <aside class="pv">
    <p style="font-weight:700;margin:0 0 8px">Live preview — your shop as customers see it</p>
    <div class="pv-card">
      <img id="pvImg" alt="Product photo preview" style="display:none">
      <div class="pv-noimg" id="pvNoimg">Your photo appears here</div>
      <div class="pv-body">
        <div class="pv-title" id="pvTitle">Your product title</div>
        <div class="pv-cat" id="pvCat"></div>
        <p class="pv-desc" id="pvDesc">The words — written by the AI or by you — appear here as you go.</p>
        <div class="pv-price" id="pvPrice">${esc(sym)} 0</div>
      </div>
    </div>
    <p class="small mut">This is your real shop page, filling in as you type. What you see here is what your customers get.</p>
  </aside>
  </div>
  </div>
  <script>
  var uploaded=[], chosen=[];
  var SYM=${JSON.stringify(sym)};
  var pvT=document.getElementById('pvTitle'),pvC=document.getElementById('pvCat'),pvD=document.getElementById('pvDesc'),pvP=document.getElementById('pvPrice'),pvImg=document.getElementById('pvImg'),pvNo=document.getElementById('pvNoimg');
  function updPv(){
    pvT.textContent=document.getElementById('fTitle').value||'Your product title';
    pvC.textContent=document.getElementById('fCat').value||'';
    pvD.textContent=document.getElementById('fDesc').value||'The words — written by the AI or by you — appear here as you go.';
    var v=parseFloat(document.getElementById('fPrice').value||'0');
    pvP.textContent=SYM+' '+(isNaN(v)?'0':v.toLocaleString());
  }
  ['fTitle','fDesc','fCat','fPrice'].forEach(function(id){document.getElementById(id).addEventListener('input',updPv);});
  function renderThumbs(){
    var box=document.getElementById('aiThumbs'); box.innerHTML='';
    chosen.forEach(function(f,i){
      var d=document.createElement('div'); d.className='th';
      var im=document.createElement('img'); im.src=URL.createObjectURL(f); im.alt='';
      var x=document.createElement('button'); x.type='button'; x.textContent='✕'; x.setAttribute('aria-label','Remove photo');
      x.addEventListener('click',function(){ chosen.splice(i,1); renderThumbs(); showFirst(); });
      d.appendChild(im); d.appendChild(x); box.appendChild(d);
    });
  }
  function showFirst(){
    if(chosen.length){ pvImg.src=URL.createObjectURL(chosen[0]); pvImg.style.display='block'; pvNo.style.display='none'; }
    else { pvImg.style.display='none'; pvNo.style.display=''; }
  }
  document.getElementById('aiFiles').addEventListener('change',function(e){
    chosen=chosen.concat([...e.target.files]).slice(0,3); e.target.value='';
    renderThumbs(); showFirst();
  });
  function fileToB64(file){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result.split(',')[1]);};r.onerror=rej;r.readAsDataURL(file);});}
  document.getElementById('aiBtn').addEventListener('click', async function(){
    var msg=document.getElementById('aiMsg');
    if(!chosen.length){msg.textContent='Choose at least one photo first — the AI needs a photo to write from.';return;}
    var btn=document.getElementById('aiBtn'); btn.classList.add('is-loading');
    try{
      msg.textContent='Sending your photos…';
      uploaded=[]; var images=[];
      for(var i=0;i<chosen.length;i++){var f=chosen[i];var data=await fileToB64(f);
        var up=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:data,mime:f.type})});
        var uj=await up.json(); if(!up.ok){msg.textContent=uj.error||'That photo did not come through. Please choose the photo again.';btn.classList.remove('is-loading');return;}
        if(uj.key) uploaded.push(uj.key); images.push({data:data,mime:f.type});}
      document.getElementById('imagesJson').value=JSON.stringify(uploaded);
      msg.textContent='Writing your product — a few seconds…';
      var res=await fetch('/api/ai-draft',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({images:images,language:document.getElementById('aiLang').value,hint:document.getElementById('aiHint').value})});
      var d=await res.json();
      if(!res.ok){msg.textContent=d.error||'That did not work — please try once more. If it keeps failing, type the product in below; typed products are always free.';btn.classList.remove('is-loading');return;}
      document.getElementById('fTitle').value=d.draft.title||'';
      document.getElementById('fDesc').value=d.draft.description||'';
      document.getElementById('fCat').value=d.draft.category||'';
      if(d.draft.suggestedPrice) document.getElementById('fPrice').value=d.draft.suggestedPrice;
      document.getElementById('aiGen').value='1';
      updPv();
      msg.textContent='Done. Read it through, set your price, and save. AI writes left this month: '+d.creditsLeft+'.';
    }catch(err){ msg.textContent='That did not work — please try once more. If it keeps failing, type the product in below; typed products are always free.'; }
    btn.classList.remove('is-loading');
  });
  </script>`;
  return page('Add product — Snaplogue', body, user);
}

// ---------------- share kit ----------------
export function sharePage(user, store, baseUrl) {
  const url = `${baseUrl}/s/${store.slug}`;
  const bio = `🛍️ Shop ${store.name} — tap the link to see our catalogue and order on WhatsApp 👇\n${url}`;
  const body = `<div class="wrap">
  <p style="margin-top:22px"><a class="backlink" href="/dashboard">← Back to dashboard</a></p>
  <h2 style="margin:6px 0 4px">Share kit — ${esc(store.name)}</h2>${dashNav(user)}
  <div class="grid">
    <div class="card"><h3>Your shop link</h3><p><a href="${esc(url)}" target="_blank">${esc(url)}</a></p>
      <p class="mut">This is the link to share everywhere: your Instagram bio, your WhatsApp status, your groups. Every order placed through it arrives in your WhatsApp.</p>
      <button class="btn small" type="button" data-copy="${esc(url)}">Copy link</button></div>
    <div class="card" style="text-align:center"><h3>QR code</h3><img src="/qr/${esc(store.slug)}.svg" alt="QR code for your shop" style="width:200px;height:200px">
      <p class="mut">Print it for your counter, or add it to your parcel slips. (Right-click or long-press to save it.)</p></div>
    <div class="card"><h3>Ready-made bio text</h3><pre style="white-space:pre-wrap;background:var(--bg-soft,#f4f1ea);padding:12px;border-radius:10px">${esc(bio)}</pre>
      <p class="mut">Written for you — copy it, paste it into your bio, done.</p>
      <button class="btn small" type="button" data-copy="${esc(bio)}">Copy bio text</button></div>
  </div>
  </div>
  <script>
  document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){
    var done=function(){var old=b.textContent;b.textContent='Copied';setTimeout(function(){b.textContent=old;},1600);};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(b.dataset.copy).then(done,done);}else{done();}
  });});
  </script>`;
  return page('Share kit — Snaplogue', body, user);
}

// ---------------- admin ----------------
export function adminPage(user, users, stores, feedback) {
  const body = `<div class="wrap">
  <h2 style="margin:26px 0 4px">Admin</h2>${dashNav(user)}
  <div class="card"><h3>Users (${users.length})</h3><ul style="padding-left:18px" class="mut">
    ${users.map((u) => `<li>${esc(u.email)} — plan: <b>${esc(u.tier || 'none')}</b> — joined ${esc(u.created_at.slice(0, 10))}</li>`).join('')}</ul></div>
  <div class="card" style="margin-top:14px"><h3>Shops (${stores.length})</h3><ul style="padding-left:18px" class="mut">
    ${stores.map((s) => `<li><a href="/s/${esc(s.slug)}">${esc(s.name)}</a> — ${esc(s.owner_email)}</li>`).join('')}</ul></div>
  <div class="card" style="margin-top:14px"><h3>Feedback (${feedback.length})</h3>
    ${feedback.map((f) => `<p style="border-top:1px solid var(--line);padding-top:8px"><b>${esc(f.email || 'user')}</b> <span class="mut">${esc(f.created_at.slice(0, 16).replace('T', ' '))}</span><br>${esc(f.message)}</p>`).join('') || '<p class="mut">Nothing yet.</p>'}</div>
  </div>`;
  return page('Admin — Snaplogue', body, user);
}

// ---------------- public storefront ----------------
// Branded header, category filter chips, clickable product view (overlay,
// basket-preserving), sticky basket bar with progressive disclosure,
// demo-only buy band. Hooks .p-card / data-title / data-price / .p-desc /
// .p-cat are copied byte-for-byte — demo photo tooling parses them.
const BAG_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 8h14l-1.2 12.1a1.8 1.8 0 0 1-1.8 1.9H8a1.8 1.8 0 0 1-1.8-1.9L5 8Z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/></svg>';

export function storefrontPage(store, products, { demo = false } = {}) {
  const cats = [];
  for (const p of products) if (p.category && !cats.includes(p.category)) cats.push(p.category);
  const cards = products.map((p) => {
    const img = JSON.parse(p.images || '[]')[0];
    return `<article class="p-card" data-id="${p.id}" data-title="${esc(p.title)}" data-price="${p.price ?? ''}" data-cat="${esc(p.category || '')}">
      <button type="button" class="p-view" data-view="${p.id}" aria-label="View ${esc(p.title)}">
      ${img ? `<img src="/uploads/${esc(img)}" alt="${esc(p.title)}" loading="lazy">` : `<span class="noimg">${BAG_SVG}</span>`}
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
  const buyBand = demo ? `<div class="buyband"><div class="buyband-in">
  <span class="bb-pill">This shop runs on Snaplogue</span>
  <p>${demo === 'prospect'
    ? `<b>We built this demo for ${esc(store.name)}, free.</b> This catalogue was built with Snaplogue from the shop's own photos. Yours can be too — pay once, never monthly.`
    : `<b>Want a shop like this one?</b> This catalogue was built with Snaplogue from the shop's own photos. Yours can be too — pay once, never monthly.`}</p>
  <a href="${WHOP_STORE}">Get your own shop — from $19 once</a>
</div></div>
<div class="buyband-slim" id="buySlim">
  <span>Like this shop? Yours is one photo away</span>
  <a href="${WHOP_STORE}">Get Snaplogue</a>
</div>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(store.name)} — order on WhatsApp</title>
<meta name="description" content="${esc(store.name)} — browse the catalogue and order on WhatsApp.">
<link rel="icon" href="/brand/snaplogue-logo.png">
<link rel="stylesheet" href="/assets/storefront.css">
<style>:root{--brand:${esc(store.color || '#009555')}}</style>
</head><body>
<header class="head">${store.logo_path ? `<img class="logo" src="/uploads/${esc(store.logo_path)}" alt="">` : `<div class="initial">${esc((store.name || 'S').trim().charAt(0).toUpperCase())}</div>`}
<h1>${esc(store.name)}</h1><p>Browse the catalogue, tap a product to see it up close, add what you like — then order on WhatsApp.</p>
${store.delivery_note ? `<p>${esc(store.delivery_note)}</p>` : ''}<span class="tag">Order on WhatsApp · No app needed</span></header>
${chips}
<main class="grid" id="grid">${cards || '<p class="empty">Nothing on the shelves just yet — check back soon.</p>'}</main>
${store.payment_instructions ? `<div class="pay"><b>How to pay:</b>\n${esc(store.payment_instructions)}</div>` : ''}
${buyBand}
<footer class="foot"><b>${esc(store.name)}</b> · Your order goes straight to our WhatsApp<br><span class="powered">Shop powered by <a href="/">Snaplogue</a></span></footer>
<div class="bar is-empty" id="basketBar">
  <div class="bar-in">
    <p class="bar-msg" id="barMsg">Sorry — we could not prepare that order. Please try again, or message the shop on WhatsApp directly.</p>
    <div class="bar-fields">
      <input id="custName" placeholder="Your name" autocomplete="name">
      <input id="custAddr" placeholder="Where should it be delivered?" autocomplete="street-address">
    </div>
    <div class="total" id="totalLine">Your basket is empty — tap + on anything you like.</div>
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
var WA=${JSON.stringify(store.whatsapp || '')};
var byId={}; PRODUCTS.forEach(function(p){byId[p.id]=p;});
var basket={}; // id -> qty
function fmt(n){ return SYM+' '+(Number.isInteger(n)?n.toLocaleString('en-US'):n.toFixed(2)); }
function basketItems(){ return Object.keys(basket).map(function(id){ return {id:id,qty:basket[id]}; }); }
function render(){
  document.querySelectorAll('.p-card').forEach(function(card){
    card.querySelector('.qval').textContent=basket[card.dataset.id]||0;
  });
  var ids=Object.keys(basket);
  var count=ids.reduce(function(a,id){return a+basket[id];},0);
  var total=ids.reduce(function(a,id){var p=byId[id];return a+(p&&p.price!=null?p.price*basket[id]:0);},0);
  var line=document.getElementById('totalLine');
  line.innerHTML=ids.length?('Total: '+fmt(total)+'<span class="count">'+count+' item'+(count>1?'s':'')+'</span>'):'Your basket is empty — tap + on anything you like.';
  document.getElementById('orderBtn').disabled=!ids.length;
  document.getElementById('basketBar').classList.toggle('is-empty',!ids.length);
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
  else { var d=document.createElement('span'); d.className='noimg'; d.innerHTML=${JSON.stringify(BAG_SVG)}; media.appendChild(d); }
  var cat=document.getElementById('pvCat');
  cat.textContent=p.cat||''; cat.style.display=p.cat?'':'none';
  document.getElementById('pvTitle').textContent=p.title;
  document.getElementById('pvPrice').textContent=p.priceText;
  document.getElementById('pvDesc').textContent=p.desc||'Ask us on WhatsApp about this one — we are happy to help.';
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
  var bar=document.getElementById('basketBar');
  bar.classList.remove('err');
  var name=document.getElementById('custName').value.trim(), addr=document.getElementById('custAddr').value.trim();
  fetch('/api/order-tap',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({slug:SLUG,items:items,customerName:name,customerAddress:addr})})
    .then(function(r){ if(!r.ok) throw new Error('order'); return r.json(); })
    .then(function(d){ if(d.url) window.location.href=d.url; else throw new Error('order'); })
    .catch(function(){ bar.classList.add('err'); if(WA) window.location.href='https://wa.me/'+WA; });
}
document.getElementById('orderBtn').addEventListener('click',submitOrder);
/* demo buy band: slim bar appears once the grid scrolls away, hides at the band */
var slim=document.getElementById('buySlim');
if(slim){
  var gridEl=document.getElementById('grid'), bandEl=document.querySelector('.buyband'), gridOut=false, bandIn=false;
  function updSlim(){ slim.classList.toggle('on', gridOut&&!bandIn); }
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){es.forEach(function(e){ if(e.target===gridEl) gridOut=!e.isIntersecting; if(bandEl&&e.target===bandEl) bandIn=e.isIntersecting; }); updSlim();},{threshold:0}).observe(gridEl);
    if(bandEl) new IntersectionObserver(function(es){es.forEach(function(e){ bandIn=e.isIntersecting; }); updSlim();}).observe(bandEl);
  }
}
render();
</script></body></html>`;
}
