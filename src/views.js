// Snaplogue — public pages (landing, sign-in, status screens).
// Markup: designer deliverable (snippets S1–S3, S9–S11, S13).
// Wording: copy deck, verbatim where it covers a screen.
// Styles: /assets/app.css (designer Section A) — no inline style blocks.
import { TIERS, WHOP_BUY, PROMISE, config } from './config.js';

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const firstImage = (p) => { try { return JSON.parse(p.images || '[]')[0] || ''; } catch { return ''; } };

export function page(title, body, user) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="p:domain_verify" content="4d4b7f04028831fdb203a32bf717bb9e"/>
<title>${esc(title)}</title>
<link rel="icon" href="/brand/snaplogue-logo.png">
<link rel="stylesheet" href="/assets/app.css">
</head><body>
<div class="topbar-sticky"><div class="wrap">
  <header class="top">
    <a class="brandmark" href="/"><img src="/brand/snaplogue-logo.png" alt="">Snaplogue</a>
    <nav>${user
      ? `<a href="/dashboard">Dashboard</a><a href="/auth/logout">Log out</a>`
      : `<a href="/login">Log in</a>`}
      <a class="btn small" href="/#pricing">Get your shop</a>
    </nav>
  </header>
</div></div>
${body}
<footer><div class="wrap">
  <p class="footline">Snaplogue — ${PROMISE}</p>
  <p class="small mut">You pay once. There is no subscription and no monthly bill — ever.</p>
  <p class="small mut"><a href="/login">Log in</a> · <a href="/s/demo">Demo shop</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="mailto:${esc(config.mailFrom)}">Support: ${esc(config.mailFrom)}</a></p>
</div></footer>
</body></html>`;
}

const tick = (t) => `<li>${esc(t)}</li>`;

function tierCard(key) {
  const t = TIERS[key];
  const lines = {
    starter: ['For your first online catalogue.', '1 shop', 'Up to 50 products', '30 AI-written products included each month', 'WhatsApp basket ordering', 'Share kit: shop link + QR code'],
    shop: ['Everything in Starter, plus:', 'Up to 300 products', '150 AI-written products included each month', 'Your logo and brand colour on your shop', 'Order log in your dashboard'],
    agency: ['For freelancers and sellers running more than one shop.', '3 shops — yours, or your clients’', 'Room for 10,000 products', '500 AI-written products included each month', 'Everything in Shop'],
  }[key];
  const btn = { starter: 'Get Starter — $19 once', shop: 'Get Shop — $39 once', agency: 'Get Agency — $79 once' }[key];
  return `<div class="tier${key === 'shop' ? ' hot' : ''}">
  ${key === 'shop' ? '<span class="pill" style="align-self:flex-start">Most shops choose this</span>' : ''}
  <h3>${t.name}</h3>
  <div class="price">$${t.price} <span class="pill">One-time</span></div>
  <p class="small mut">One-time payment. Yours for good.</p>
  <ul>${lines.map(tick).join('')}</ul>
  <a class="btn block" href="${WHOP_BUY[key]}">${btn}</a>
</div>`;
}

export function landingPage(user, demoStore, demoProducts = []) {
  const tiles = demoProducts.slice(0, 4).map((p) => {
    const img = firstImage(p);
    return `<div>${img ? `<img src="/uploads/${esc(img)}" alt="">` : ''}<div><b>${esc(p.title)}</b><br>£${Number(p.price || 0)}</div></div>`;
  }).join('');
  const phone = demoStore ? `<div class="hero-phone" aria-hidden="true">
    <div class="hp-head"><span class="hp-initial">${esc((demoStore.name || 'S').trim().charAt(0).toUpperCase())}</span><b>${esc(demoStore.name)}</b></div>
    <div class="hp-grid">${tiles}</div>
    <button class="order" type="button" style="margin-top:12px">Order on WhatsApp</button>
  </div>` : '';
  const body = `
<div class="hero-band"><div class="wrap">
  <span class="pill">One-time price · No subscription</span>
  <h1 class="display">${PROMISE}</h1>
  <p class="sub">Send us photos of your products. Snaplogue writes the titles, descriptions and categories, and builds your online catalogue. Customers order from the catalogue, and each order arrives in your WhatsApp, ready to confirm.</p>
  <a class="btn white" href="#pricing">Get your shop — pay once</a><br>
  <a class="quiet" href="/s/demo">See a live demo shop</a>
  <p class="small" style="color:#cdeee0">One payment. No subscription. No per-message fees.</p>
  ${phone}
</div></div>
<div class="wrap">
  <div class="trustrow"><span>Pay once — yours for good</span><span>Orders land in your WhatsApp</span><span>Your number stays the same</span><span>No per-message fees, ever</span></div>

  <section>
    <div class="sec-head"><h2>Selling is not the hard part. The typing is.</h2>
    <p class="lede">Your customers already find you on WhatsApp and Instagram. Selling works. What eats your day is everything around it:</p></div>
    <ul class="pain">
      <li>Every new product means typing a title, a description and a price — one by one, every time.</li>
      <li>“Price please?” messages all day, because there is no catalogue link you can simply send.</li>
      <li>Orders scattered across chats, DMs and voice notes, with totals worked out in your head late at night.</li>
    </ul>
  </section>

  <section>
    <div class="sec-head"><h2>You have probably tried these already</h2></div>
    <div class="grid3">
      <div class="card"><h3>Doing it by hand</h3><p>The WhatsApp Business catalogue is free, but you type every product into it yourself, forever. You pay with your hours.</p></div>
      <div class="card"><h3>Monthly tools</h3><p>Storefront tools charge around $29 a month. The big WhatsApp platforms charge $59 to $279 a month, plus a fee on every message. That rent never ends.</p></div>
      <div class="card"><h3>Paying someone</h3><p>A freelancer builds your catalogue once. Then a price changes or a new product arrives, and you are waiting on someone else again.</p></div>
    </div>
  </section>

  <section>
    <div class="sec-head"><h2>What Snaplogue gives you</h2></div>
    <div class="grid3">
      <div class="card"><h3>1. A catalogue that writes itself</h3><p>Add a photo. Snaplogue writes the title, description and category. Read it, change anything you like, publish. Writing is in English, with Urdu, Roman Urdu and Spanish available if your customers prefer them.</p></div>
      <div class="card"><h3>2. Orders that arrive ready</h3><p>Customers fill a basket and tap “Order on WhatsApp”. You receive one clear message: the items, the quantities and the total. You just confirm.</p></div>
      <div class="card"><h3>3. You keep your number and your money</h3><p>Your WhatsApp number stays exactly as it is. Customers pay you directly — bank transfer, card, cash on delivery, or the methods your customers already use. Snaplogue never takes a cut of your sales.</p></div>
    </div>
  </section>

  <section>
    <div class="sec-head"><h2>Live in three steps</h2></div>
    <div class="steps">
      <div class="step"><span class="stepnum">1</span><h3>Pay once</h3><p>Choose your plan and pay on the secure Whop checkout. Use the same email at checkout that you will sign in with here — your access switches on automatically.</p></div>
      <div class="step"><span class="stepnum">2</span><h3>Set up your shop</h3><p>Four short answers: your shop name, your WhatsApp number, your currency, and how customers pay you.</p></div>
      <div class="step"><span class="stepnum">3</span><h3>Add products from photos</h3><p>Upload a photo, check the words, publish. Then put your shop link in your bio and your status, and orders start arriving on WhatsApp.</p></div>
    </div>
  </section>

  <section>
    <div class="sec-head"><h2>See a real Snaplogue shop</h2>
    <p class="lede">This demo catalogue was built with Snaplogue, from product photos, the same way yours will be. Open it, add something to the basket, and see exactly what your customers will see.</p></div>
    <div class="demo-frame"><iframe src="/s/demo" title="Snaplogue demo shop" loading="lazy"></iframe></div>
    <p style="margin-top:14px"><a class="btn" href="/s/demo">Open the demo shop</a></p>
  </section>

  <section id="pricing">
    <div class="sec-head"><h2>$39 once. Not $39 a month. Once.</h2>
    <p class="lede">No subscription. No per-message fees. No wallet to top up.</p>
    <p>Every plan includes a monthly allowance of AI-written products. When the month’s allowance runs out, you can still add products by typing them yourself — your shop never closes, and you never pay again.</p></div>
    <div class="grid3">${tierCard('starter')}${tierCard('shop')}${tierCard('agency')}</div>
    <p class="small mut" style="margin-top:14px">Checkout is secure, on Whop. Pay with the email you will sign in with here — your access switches on automatically. We never see or store your card details.</p>
    <div class="alert ok" style="margin-top:14px">If Snaplogue cannot turn your photos into a working catalogue, email us within 14 days of buying and we will refund you.</div>
    <h3 style="margin-top:28px">Three years, side by side</h3>
    <div class="comparebar"><div><span>Wati — 3 years</span><b>≈ $2,124</b></div><div class="us"><span>Snaplogue Shop — once</span><b>$39</b></div></div>
    <p>Wati, a subscription WhatsApp platform, charges about $708 a year at its published prices — and per-message fees come on top of that, every year. Snaplogue Shop is $39, paid once. Same years of selling on WhatsApp, without the yearly bill.</p>
  </section>

  <section>
    <div class="sec-head"><h2>Things we will never charge for</h2></div>
    <div class="grid3">
      <div class="card"><h3>Products you type yourself</h3><p>Type a product in by hand any time — free, with no limit. The monthly allowance covers AI-written products only, and it is already included in what you paid.</p></div>
      <div class="card"><h3>Orders</h3><p>Every order that lands on your WhatsApp is free. There is no per-order fee.</p></div>
      <div class="card"><h3>Catalogue visits</h3><p>Ten visitors or ten thousand — the price is the same. Views are never charged.</p></div>
      <div class="card"><h3>Support and your own number</h3><p>Help when you need it, on the WhatsApp number you already have. No seat fees, no extra-number fees, no add-ons later.</p></div>
    </div>
    <p style="margin-top:14px"><b>No add-on menu. No packs. No per-anything pricing — anywhere in Snaplogue, ever.</b></p>
  </section>

  <section>
    <div class="sec-head"><h2>Questions, answered straight</h2></div>
    ${[
      ['I already have a WhatsApp number my customers know. Do I have to change it?', 'No. Your WhatsApp stays exactly as it is — nothing to delete, nothing to verify. Snaplogue gives you a catalogue link. When a customer orders, the order arrives as a normal message in the WhatsApp you already use. The big platforms make you move onto their system and start again. We never ask for that.'],
      ['Is there a setup fee, or anything else to pay later?', 'No. The plan price is the whole price: $19, $39 or $79, paid once. There is no onboarding fee, no activation fee, and no paid “help package” waiting at a difficult step. Setup is four short questions.'],
      ['Do you charge per message, like the big WhatsApp platforms?', 'No. There is no per-message pricing in Snaplogue at all. Orders arrive in your normal WhatsApp, and receiving them costs what receiving any WhatsApp message costs: nothing. No wallet, no message packs, no surprise bill at the end of the month.'],
      ['Will this work for a shop like mine?', 'If you sell products your customers can see in a photo — cakes, clothes, gifts, flowers, food, beauty products — yes. Open the demo shop on this page and try the basket yourself. That is exactly what your customers will get.'],
      ['What if I need a bigger plan later?', 'Upgrading costs only the difference between the two plans, paid once. Nothing renews. Your shop, your products and your link carry over unchanged.'],
      ['How do I cancel?', 'There is nothing to cancel. There is no subscription, no renewal date and no balance to lose. You paid once and the shop is yours. You can also download your full product list as a CSV file at any time, in one click, from your products page — your data is never locked in.'],
      ['What if it does not work for my shop?', 'Email us within 14 days of buying and we will refund you if Snaplogue cannot turn your photos into a working catalogue. That promise is printed next to the prices above, not buried down here.'],
      ['How do I pay, and is it safe?', 'Checkout is on Whop. Pay by card or any payment method Whop offers at checkout. We never see or store your card details. Buy with the email you will sign in with here, and your access switches on automatically — no licence key to type, nothing to install.'],
      ['Who helps me if I get stuck?', 'Us. Email us and a person replies. Support is the same on every plan — it is not a paid extra.'],
    ].map(([q, a]) => `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
  </section>
</div>
<div class="footband"><div class="wrap">
  <h2>The photo on your phone could be a shop page by tonight.</h2>
  <p>${PROMISE}</p>
  <a class="btn white" href="#pricing">Get your shop — pay once</a>
</div></div>`;
  return page('Snaplogue — your WhatsApp shop, built by AI from your photos', body, user);
}

// ---------- sign-in (designer S9; copy deck §3) ----------
export function loginPage({ error = '', devLink = '', devBypass = false } = {}) {
  const body = `<div class="wrap"><div class="formbox">
  <img class="mark" src="/brand/snaplogue-logo.png" alt="">
  <h2 class="center">Sign in to Snaplogue</h2>
  <p class="mut center">Enter the email you used when you bought your plan on Whop. We will email you a sign-in link — no password to remember.</p>
  ${error ? `<div class="alert err">${esc(error)}</div>` : ''}
  ${devLink ? `<div class="alert ok">Dev mode: <a href="${esc(devLink)}">open your sign-in link</a> (shown on screen in this preview — no email is sent).</div>` : ''}
  <form method="post" action="/auth/request">
    <div class="field"><label for="li-email">Your email</label>
      <input id="li-email" type="email" name="email" required autocomplete="email" placeholder="you@example.com">
    </div>
    <button class="btn block">Email me my sign-in link</button>
  </form>
  <p class="small mut center" style="margin-top:16px">Bought with a different email? Use that one here — your plan is attached to the email you paid with.</p>
  <p class="small mut center">Not bought yet? <a href="/#pricing">See the one-time plans</a></p>
  ${devBypass ? `<div class="card" style="margin-top:18px"><h3>Preview a plan</h3>
  <p class="small mut">For previewing only — choose a plan to open the dashboard.</p>
  <form method="post" action="/dev-login">
    <div class="field"><label for="pv-email">Email</label><input id="pv-email" type="email" name="email" required placeholder="you@example.com"></div>
    <div class="field"><label for="pv-tier">Plan</label><select id="pv-tier" name="tier">
      <option value="starter">Starter — $19 once</option>
      <option value="shop" selected>Shop — $39 once</option>
      <option value="agency">Agency — $79 once</option>
      <option value="">No plan</option>
    </select></div>
    <button class="btn ghost block">Preview</button>
  </form></div>` : ''}
</div></div>`;
  return page('Sign in — Snaplogue', body, null);
}

// ---------- sent state (designer S10; copy deck §3 Version A) ----------
// Rendered ONLY when the mail provider confirmed the send.
export function sentPage(email) {
  const body = `<div class="wrap"><div class="statusbox">
  <div class="sb-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 12.5 9.5 18 20 6.5"/></svg></div>
  <h2>Check your inbox</h2>
  <p class="mut">Check your inbox — your sign-in link is on its way to</p>
  <p class="sb-email">${esc(email)}</p>
  <p class="mut">It works for the next 15 minutes. Open it in this same browser.</p>
  <a class="btn block" href="mailto:">Open your email app</a>
  <form method="post" action="/auth/request" id="resendForm">
    <input type="hidden" name="email" value="${esc(email)}">
    <button class="btn ghost block" id="resendBtn" type="submit" disabled>Resend link · <span id="resendCount">1:00</span></button>
  </form>
  <p class="resend-note">Sign-in links work only once, and asking for a new link cancels the old one — always use the newest link.</p>
  <p class="small mut">Not there? Check your spam folder, then request a new link above. <a href="/login">Use a different email</a></p>
</div></div>
<script>
(function(){var b=document.getElementById('resendBtn'),c=document.getElementById('resendCount'),s=60;
var t=setInterval(function(){s--;if(s<=0){clearInterval(t);b.disabled=false;b.textContent='Resend link';return;}
c.textContent='0:'+String(s).padStart(2,'0');},1000);})();
</script>`;
  return page('Check your inbox — Snaplogue', body, null);
}

// ---------- mail-down state (designer S10 variant; copy deck §3 Version B) ----------
// The honest failure screen. The success layout above must NEVER render
// when no email was sent.
export function mailDownPage() {
  const body = `<div class="wrap"><div class="statusbox">
  <div class="sb-icon amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor"/></svg></div>
  <h2>We could not send your sign-in email</h2>
  <div class="alert err">We could not send your sign-in email just now. Nothing was sent, so please do not wait for it. Try again in a few minutes — and if it keeps failing, email us and we will get you in.</div>
  <p class="mut">Email us at <a href="mailto:${esc(config.mailFrom)}">${esc(config.mailFrom)}</a> and we will get you signed in.</p>
  <a class="btn block" href="/login">Try again</a>
</div></div>`;
  return page('Sign-in email could not be sent — Snaplogue', body, null);
}

// ---------- link problem state (copy deck §3 + QA M5 distinct states) ----------
export function expiredPage(state, email = '') {
  const heads = {
    expired: 'That sign-in link has expired',
    used: 'That sign-in link has already been used',
    replaced: 'That link was replaced by a newer one',
    invalid: 'That sign-in link is not one of ours',
  };
  const first = {
    expired: 'Sign-in links work for 15 minutes, for your safety.',
    used: 'Sign-in links work only once, and asking for a new link cancels the old one.',
    replaced: 'Sign-in links work only once, and asking for a new link cancels the old one.',
    invalid: 'It may have been mistyped, or cut off when it was copied.',
  };
  const body = `<div class="wrap"><div class="statusbox">
  <img class="mark" src="/brand/snaplogue-logo.png" alt="" style="width:56px;height:56px;border-radius:14px">
  <h2>${heads[state] || heads.invalid}</h2>
  <p class="mut">${first[state] || first.invalid} Enter your email below and we will send you a fresh link. Open the newest link, in this same browser.</p>
  <form method="post" action="/auth/request">
    <div class="field"><label for="ex-email">Your email</label>
      <input id="ex-email" type="email" name="email" required autocomplete="email" placeholder="you@example.com" value="${esc(email)}">
    </div>
    <button class="btn block">Send me a fresh link</button>
  </form>
</div></div>`;
  return page('Sign-in link problem — Snaplogue', body, null);
}

// ---------- friendly 404 (designer S13; copy deck §7) ----------
export function notFoundPage(user) {
  const body = `<div class="wrap"><div class="statusbox">
  <img class="mark" src="/brand/snaplogue-logo.png" alt="" style="width:56px;height:56px;border-radius:14px">
  <h2>This page does not exist</h2>
  <p class="mut">This page does not exist. Head back to the home page, or sign in to find your shop.</p>
  <a class="btn block" href="/">Go to the home page</a>
  <p class="small mut" style="margin-top:12px"><a href="/login">Sign in to find your shop</a></p>
</div></div>`;
  return page('Page not found — Snaplogue', body, user);
}

// ---------- privacy & terms (plain language, only what the app really does) ----------
export function privacyPage(user) {
  const body = `<div class="wrap"><div style="max-width:680px;margin:0 auto;padding:10px 0 20px">
  <h2>Privacy</h2>
  <p class="mut">Last updated: 8 December 2026. This page says, in plain words, what Snaplogue stores and why. If anything here is unclear, email us at <a href="mailto:${esc(config.mailFrom)}">${esc(config.mailFrom)}</a>.</p>

  <h3>What we store</h3>
  <p><b>Your account:</b> your email address. That is how you sign in — we email you a sign-in link instead of using passwords.</p>
  <p><b>Your shop:</b> the details you enter — shop name, WhatsApp number, currency, payment instructions, delivery note, brand colour and logo.</p>
  <p><b>Your products:</b> the photos you upload and the titles, descriptions, categories and prices you publish.</p>
  <p><b>Orders:</b> when a customer places an order, we keep a record of the items, the total, and the name and delivery address the customer typed in, so you can see your orders in your dashboard. The order itself is sent to your WhatsApp — that is how the product works.</p>
  <p><b>Small things:</b> how many AI-written products you have used this month, and any feedback you send us.</p>

  <h3>What we do not store</h3>
  <p>We never see or store your card details. Payments are handled by Whop, and Whop has its own privacy policy. We do not track you or your customers across other websites.</p>

  <h3>How your information is used</h3>
  <p>Only to run your shop: showing your catalogue, sending orders to your WhatsApp, emailing you sign-in links, and showing you your orders and usage. Our emails to you are transactional only — sign-in links and replies to things you asked us. We do not send marketing emails.</p>

  <h3>Sharing</h3>
  <p>We do not sell personal data — yours or your customers'. A small number of services help us run Snaplogue (hosting, email delivery, the AI that writes product text, and Whop for payments). They process information only so the service works. When a customer orders, their order — including the name and address they typed — goes to the shop they ordered from, over WhatsApp.</p>

  <h3>Your customers</h3>
  <p>If you run a shop on Snaplogue, the customer information in your orders is yours to handle responsibly. Customers order by sending a WhatsApp message to your number.</p>

  <h3>Keeping and deleting your information</h3>
  <p>We keep your shop's information while your account exists. You can download your products and orders as CSV files at any time. To delete your account and shop data, email us and we will remove it.</p>
  </div></div>`;
  return page('Privacy — Snaplogue', body, user);
}

export function termsPage(user) {
  const body = `<div class="wrap"><div style="max-width:680px;margin:0 auto;padding:10px 0 20px">
  <h2>Terms</h2>
  <p class="mut">Last updated: 8 December 2026. Plain words, the same as the rest of Snaplogue. Questions: <a href="mailto:${esc(config.mailFrom)}">${esc(config.mailFrom)}</a>.</p>

  <h3>What Snaplogue is</h3>
  <p>Snaplogue builds a hosted online catalogue from your product photos and sends customer orders to your WhatsApp. We provide the tool. You are the seller: the sale is between you and your customer, and your prices, products and payment arrangements are yours.</p>

  <h3>Plans and payment</h3>
  <p>Plans are a one-time payment, made on Whop at the prices shown on this site. Nothing renews and there is no subscription. Each plan has the shop, product and monthly AI-writing allowances shown on the pricing page. The AI allowance refreshes each month and is included in what you paid; products you type yourself are always free and unlimited. Upgrading costs only the difference between the two plans, paid once.</p>

  <h3>Refunds</h3>
  <p>If Snaplogue cannot turn your photos into a working catalogue, email us within 14 days of buying and we will refund you.</p>

  <h3>Your responsibilities</h3>
  <p>Use Snaplogue only for your own business and with content you have the right to use — your photos, your words, your products. Keep your product information and prices accurate. The WhatsApp number on your shop must be yours. Follow the laws that apply to your business, including tax and consumer rules in your country.</p>

  <h3>Fair use</h3>
  <p>Do not use Snaplogue to sell illegal goods, to send spam, or to publish content that infringes someone else's rights. We may suspend a shop that breaks these rules.</p>

  <h3>Availability and your data</h3>
  <p>We work to keep Snaplogue running, but we cannot promise the service will never be interrupted. Your data is not locked in: you can download your full product list and order log as CSV files at any time, in one click.</p>

  <h3>Liability</h3>
  <p>Snaplogue is provided as it is. To the extent the law allows, our liability is limited to the amount you paid for your plan. Nothing in these terms removes rights you have under the law.</p>

  <h3>Changes</h3>
  <p>If we change these terms, we will post the new version on this page. Continuing to use Snaplogue after a change means you accept the updated terms.</p>
  </div></div>`;
  return page('Terms — Snaplogue', body, user);
}

// ---------- signed in, no plan (copy deck §3; QA B3) ----------
export function noAccessPage(user) {
  const body = `<div class="wrap"><div class="statusbox">
  <img class="mark" src="/brand/snaplogue-logo.png" alt="" style="width:56px;height:56px;border-radius:14px">
  <h2>Your plan is not active yet</h2>
  <p class="mut">You are signed in as <b>${esc(user.email)}</b>, but we cannot find a Snaplogue plan under this email yet.</p>
  <p class="mut">Get a plan on Whop using <b>this same email</b>, and your access switches on by itself — no key to type, nothing to install.</p>
  <a class="btn block" href="/#pricing">See the plans and prices</a>
  <p class="small mut" style="margin-top:12px">Bought with a different email? <a href="/auth/logout">Log out</a> and sign in with that one.</p>
</div></div>`;
  return page('Your plan is not active yet — Snaplogue', body, user);
}
