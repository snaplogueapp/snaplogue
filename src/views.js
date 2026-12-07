// Landing page + auth pages. Copy rules (playbooks):
//  - Oren: ONE promise phrase, identical everywhere; differentiation in the first screen.
//  - Hormozi: outcome first, CLOSER structure, FAQ pre-answers the 7 beliefs.
//  - Price is ONE-TIME, always. AI credits are usage included with the plan — never a charge.
export const PROMISE = 'Your WhatsApp shop, built by AI from your photos — pay once, never monthly.';
export const CREDIT_LINE = 'AI writes included each month with your one-time plan — you never pay again.';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = `
:root{--green:#0e7a3d;--dark:#12211a;--mut:#5a6b62;--bg:#f7f5f0;--card:#fff;--line:#e5e0d5}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:var(--bg);color:var(--dark);line-height:1.55}
a{color:var(--green)}img{max-width:100%}
.wrap{max-width:1060px;margin:0 auto;padding:0 18px}
.btn{display:inline-block;background:var(--green);color:#fff!important;padding:13px 26px;border-radius:10px;font-weight:700;text-decoration:none;border:0;cursor:pointer;font-size:16px}
.btn.ghost{background:#fff;color:var(--green)!important;border:2px solid var(--green)}
.btn.small{padding:8px 16px;font-size:14px}
header.top{display:flex;justify-content:space-between;align-items:center;padding:16px 0}
.logo{font-weight:800;font-size:22px;color:var(--dark);text-decoration:none}.logo span{color:var(--green)}
.hero{text-align:center;padding:44px 0 30px}
.hero h1{font-size:clamp(30px,5.4vw,50px);line-height:1.12;margin:0 0 14px}
.hero p.sub{font-size:clamp(17px,2.4vw,21px);color:var(--mut);max-width:680px;margin:0 auto 24px}
.anchor{display:inline-block;background:#fff3d6;border:1px solid #ecd28a;border-radius:999px;padding:7px 16px;font-weight:700;margin-bottom:18px}
section{padding:34px 0}
h2{font-size:clamp(23px,3.4vw,32px);margin:0 0 8px}
.lede{color:var(--mut);max-width:720px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin-top:18px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:20px}
.card h3{margin:0 0 6px;font-size:18px}.card p{margin:0;color:var(--mut)}
.pain{background:#fff;border:1px solid var(--line);border-radius:14px;padding:22px;margin-top:16px}
.pain li{margin:6px 0}
table.tiers{width:100%;border-collapse:separate;border-spacing:0 10px}
.tier{background:#fff;border:1px solid var(--line);border-radius:14px;padding:22px;vertical-align:top}
.tier.hot{border:2px solid var(--green)}
.tier .price{font-size:34px;font-weight:800}.tier .once{color:var(--green);font-weight:700}
.tier ul{padding-left:18px;color:var(--mut)}.tier li{margin:5px 0}
details{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 18px;margin:10px 0}
summary{font-weight:700;cursor:pointer}
details p{color:var(--mut);margin:8px 0 2px}
footer{padding:30px 0 44px;color:var(--mut);font-size:14px;text-align:center}
.steps{counter-reset:st}.step{display:flex;gap:14px;margin:14px 0}
.step b.n{background:var(--green);color:#fff;border-radius:50%;width:30px;height:30px;flex:0 0 30px;display:flex;align-items:center;justify-content:center}
input,select,textarea{width:100%;padding:11px 12px;border:1px solid #cfd4cf;border-radius:9px;font-size:16px;margin:5px 0 13px;background:#fff}
label{font-weight:600;font-size:14px}
.formbox{max-width:460px;margin:34px auto;background:#fff;border:1px solid var(--line);border-radius:14px;padding:26px}
.note{background:#eef7f0;border:1px solid #cfe6d5;border-radius:10px;padding:12px 14px;font-size:14px}
.err{background:#fdeeee;border:1px solid #f2c2c2;border-radius:10px;padding:12px 14px}
.chip{display:inline-block;border:1.5px solid var(--green);color:var(--green);background:#fff;border-radius:999px;padding:5px 12px;margin:0 6px 8px 0;cursor:pointer;font-size:14px;font-weight:600}
.chip.on{background:var(--green);color:#fff}
table.cost{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:12px;margin-top:16px}
table.cost th,table.cost td{padding:12px 14px;text-align:left;vertical-align:top}
table.cost tr+tr td{border-top:1px solid var(--line)}
.prodwrap{display:grid;gap:16px;grid-template-columns:1fr}
@media(min-width:920px){.prodwrap{grid-template-columns:minmax(0,1fr) 300px;align-items:start}}
.pv{position:sticky;top:12px}
.pv-card{background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden}
.pv-card img{width:100%;height:170px;object-fit:cover;display:block}
.pv-noimg{height:170px;display:flex;align-items:center;justify-content:center;color:#999;background:#eee;font-size:14px}
.pv-body{padding:12px 14px}.pv-title{font-weight:700;font-size:17px}.pv-cat{font-size:12px;color:var(--green)}
.pv-desc{font-size:13px;color:var(--mut);margin:6px 0}.pv-price{font-weight:800;font-size:17px}
`;

export function page(title, body, { user } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — Snaplogue</title><style>${CSS}</style></head>
<body><div class="wrap">
<header class="top"><a class="logo" href="/">Snap<span>logue</span></a>
<nav>${user ? `<a href="/dashboard">Dashboard</a> &nbsp;·&nbsp; <a href="/auth/logout">Log out</a>` : `<a href="/login">Log in</a> &nbsp; <a class="btn small" href="#pricing">Get your shop</a>`}</nav></header>
${body}
<footer>Snaplogue — ${esc(PROMISE)}<br>You pay once. There's no subscription, and there's no monthly bill — ever.</footer>
</div></body></html>`;
}

// REA blueprint order 8: the FAQ is Wati's own 7 questions, inverted — the
// market's real objections, answered with our mechanics. (Order 9's refund
// line appears here AND in the price block above.)
const FAQ = [
  ['I already have a WhatsApp number my customers know. Do I have to change it?', 'No. Your WhatsApp stays exactly as it is. Nothing to delete, nothing to verify. Snaplogue gives you a catalogue link; when a customer orders, the order arrives as a normal message in the WhatsApp you already have. The big platforms make you delete your account and start over on their API — we never ask for that.'],
  ['Is there a setup fee?', 'Nope. The price of your plan is the whole price: $19, $39 or $79, once. No onboarding fee, no activation fee, and no paid “help package” waiting for you at the tricky steps — the setup is four questions, and your first product can be live in about a minute.'],
  ['Do you charge per message, like the big WhatsApp platforms?', 'We don’t have per-message charges — there is no per-message pricing in Snaplogue at all. Orders land in your normal WhatsApp, and receiving them costs exactly what receiving any WhatsApp message costs: nothing. No wallet, no message packs, no surprise bill at the end of the month.'],
  ['What if I need a bigger plan later?', 'Tiers are one-time too. Upgrading later costs just the difference between the two plans, paid once — you never restart a bill, and there is nothing that renews. Your shop, products and link carry over untouched.'],
  ['How do I cancel?', 'There is nothing to cancel. There is no subscription, no renewal date and no wallet balance to lose. You paid once and the shop is yours — and you can export your full product list as a CSV file at any time, in one click, from your products page.'],
  ['What if it doesn’t work for my shop?', 'If Snaplogue can’t turn your photos into a working catalogue, email us within 14 days and we refund you. That promise is printed in the price block above, not buried down here — a tool you can leave is a tool you can afford to try.'],
  ['How do I pay, and is it safe?', 'Checkout is on Whop — pay by card or any payment type Whop offers at checkout. We never see or store your card details. Buy with the email you will sign in with here and your access switches on automatically — no licence key to type, nothing to install.'],
];

export function landingPage(user) {
  const body = `
<div class="hero">
  <h1>${esc(PROMISE)}</h1>
  <p class="sub">You upload photos of your products, and the catalogue basically writes itself — titles, descriptions, the lot, in English (Urdu, Roman Urdu and Spanish are in there too if your customers want them). People tap to order, and the whole order just lands in your WhatsApp, ready to confirm.</p>
  <a class="btn" href="#pricing">Build my shop — pay once</a>
  &nbsp;<a class="btn ghost" href="/login">I already bought — log in</a>
</div>

<section>
  <h2>Selling isn't the hard part. The typing is.</h2>
  <p class="lede">Your customers are already on WhatsApp and Instagram — that's where they find you, boutique in London, kitchen table in Birmingham, wherever. The selling part works. It's everything around it that eats your day:</p>
  <div class="pain"><ul>
    <li>Every new product means another photo, then typing out a title, a description, a price. One by one. Every single time.</li>
    <li>The “price please?” messages. You answer the same question all day because there's no catalogue you can just send a link to.</li>
    <li>Orders scattered across chats, DMs and voice notes, and you adding up items and totals in your head at midnight.</li>
  </ul></div>
</section>

<section>
  <h2>You've probably tried these already</h2>
  <div class="grid">
    <div class="card"><h3>Doing it by hand</h3><p>The WhatsApp Business catalogue costs nothing, true. But you type every product into it yourself, forever. Your hours are what you pay with.</p></div>
    <div class="card"><h3>Monthly tools</h3><p>Storefront tools want $29 a month. The big WhatsApp platforms run $59 to $279 a month, and then charge per message on top. Forever is a long time to pay rent on your own shop.</p></div>
    <div class="card"><h3>Paying someone</h3><p>A freelancer will build your catalogue once, nicely. Then a price changes, a new product arrives, and you're waiting on someone else again.</p></div>
  </div>
</section>

<section>
  <h2>What Snaplogue gives you</h2>
  <div class="grid">
    <div class="card"><h3>1. A catalogue that writes itself</h3><p>Photo goes in, a proper listing comes out — title, description, category, in English unless you pick another language. Read it, tweak it if you want, tap publish. Most products take under a minute.</p></div>
    <div class="card"><h3>2. Orders that arrive ready</h3><p>Customers fill a basket and tap “Order on WhatsApp”. What you get is one tidy message: what they want, how many, and the total. You just confirm it. No more piecing orders together from five different chats.</p></div>
    <div class="card"><h3>3. Get paid your way</h3><p>Bank transfer, card, cash on delivery — or JazzCash and Easypaisa if that's how your customers pay. Your payment details sit on your shop page in your currency, pounds, euros, dollars. And there's no subscription sitting between you and your own customers.</p></div>
  </div>
</section>

<section>
  <h2>Live in three steps</h2>
  <div class="steps">
    <div class="step"><b class="n">1</b><div><b>Pay once</b> on the secure Whop checkout and sign in here with the same email. Your plan activates instantly.</div></div>
    <div class="step"><b class="n">2</b><div><b>Set up your shop</b> — four quick answers: name, WhatsApp number, currency, how customers pay you. Then you're straight onto adding your first product. Most sellers are live within about 10 minutes of paying.</div></div>
    <div class="step"><b class="n">3</b><div><b>Add products from photos</b>, put your shop link in your bio, your status, your groups — and orders start landing on your WhatsApp.</div></div>
  </div>
</section>

<section id="pricing">
  <h2>$39 once. Not $39 a month. Once.</h2>
  <p class="lede">No subscription. No per-message fees. No wallet to top up.</p>
  <p class="lede">Wati answers your customers. Snaplogue gives you something to sell them. We build the catalogue Wati assumes you already have. Most small shops don't have one yet — that missing catalogue is the bit we make.</p>
  <p class="lede">${esc(CREDIT_LINE)} When a month’s AI writes run out, you can still add products by typing them yourself — your shop never closes.</p>
  <div class="card" style="margin:0 0 18px"><h3 style="margin-top:0">Three years, side by side</h3><p>Do the maths with us. Wati Growth, at their published prices, is $59 a month. Over three years that's $59 × 36 = <b>$2,124</b> — and the per-message charges come on top of that. Snaplogue Shop is <b>$39, once</b>. Same three years of selling on WhatsApp, and $2,085 stays in your pocket.</p></div>
  <div class="grid">
    <div class="tier"><h3>Starter</h3><div class="price">$19 <span class="once">one-time</span></div>
      <p style="color:var(--mut);margin:2px 0 10px">Pay once — never monthly.</p>
      <ul><li>1 shop</li><li>Up to 50 products</li><li>30 AI product-writes included each month</li><li>WhatsApp basket ordering</li><li>Share kit: link + QR code</li></ul>
      <a class="btn" href="/login">Start with Starter</a></div>
    <div class="tier hot"><h3>Shop — Most shops pick this</h3><div class="price">$39 <span class="once">one-time</span></div>
      <p style="color:var(--mut);margin:2px 0 10px">Pay once — never monthly.</p>
      <ul><li>1 shop</li><li>Up to 300 products</li><li>150 AI product-writes included each month</li><li>Your logo &amp; brand colour</li><li>Order log in your dashboard</li><li>Share kit: link + QR code</li></ul>
      <a class="btn" href="/login">Start with Shop</a></div>
    <div class="tier"><h3>Agency</h3><div class="price">$79 <span class="once">one-time</span></div>
      <p style="color:var(--mut);margin:2px 0 10px">Pay once — never monthly.</p>
      <ul><li>3 shops — for you or your clients</li><li>Room for 10,000 products</li><li>500 AI product-writes included each month</li><li>Everything in Shop</li><li>Built for freelancers who set up shops for others</li></ul>
      <a class="btn" href="/login">Start with Agency</a></div>
  </div>
  <p class="note">Checkout is on Whop (you will be sent there from your welcome email / our store page). Buy with the email you will sign in with here — your access switches on automatically.</p>
  <p class="note"><b>Our promise:</b> If Snaplogue can’t turn your photos into a working catalogue, email us within 14 days and we refund you.</p>
  <h3 style="margin-top:26px">What's included — all of it</h3>
  <p style="color:var(--mut)">AI writing runs on free AI allowances, so each plan includes a monthly number of AI-written products. Typing products yourself is always unlimited and always free.</p>
  <div class="grid">
    <div class="card"><h3>Every plan includes</h3><p>Your catalogue link, WhatsApp basket ordering, the share kit (link, QR code and ready-made bio text), the order log in your dashboard, and a one-click CSV export of your products and orders whenever you want them. Support isn't tiered either — everyone gets the same help. And we never touch your money: customers pay you directly, exactly like they do now.</p></div>
    <div class="card"><h3>See it before you believe it</h3><p>Don't take our word for it — <a href="/s/demo" target="_blank"><b>this demo catalogue</b></a> was made with Snaplogue in about 6 minutes, words and all. We could show you star ratings and user counts, but honestly, the shop itself is the proof.</p></div>
  </div>
</section>

<section>
  <h2>Things we will never charge for</h2>
  <div class="grid">
    <div class="card"><h3>Products you type yourself</h3><p>If you'd rather type a product in by hand, go ahead — it's free and there's no limit. The monthly allowance is only about AI-written ones, and that's already included in what you paid.</p></div>
    <div class="card"><h3>Orders</h3><p>Every order that lands on your WhatsApp is free. There's no per-order fee hiding anywhere.</p></div>
    <div class="card"><h3>Catalogue visits</h3><p>Ten people browse your shop or ten thousand — same price. Views are not a thing we charge for.</p></div>
    <div class="card"><h3>Support &amp; your own number</h3><p>Help when you need it, on the WhatsApp number you already have. No seat fees, no extra-number fees, no add-ons appearing later.</p></div>
  </div>
  <p class="lede" style="margin-top:14px">No add-on menu. No packs. No per-anything pricing — anywhere in the product, ever.</p>
</section>

<section>
  <h2>Questions, answered straight</h2>
  ${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</section>

<section style="text-align:center">
  <h2>That photo on your phone could be a shop page by tonight.</h2>
  <p class="lede" style="margin:0 auto 18px">${esc(PROMISE)}</p>
  <a class="btn" href="#pricing">Build my shop — pay once</a>
</section>`;
  return page('WhatsApp AI Catalogue Builder', body, { user });
}

export function loginPage({ devLink = '', error = '', devBypass = false } = {}) {
  const body = `<div class="formbox">
  <h2 style="margin-top:0">Welcome back</h2>
  <p style="color:var(--mut)">Pop in the <b>same email</b> you used on Whop and we'll send you a sign-in link. That's it — no password to remember, ever.</p>
  ${error ? `<p class="err">${esc(error)}</p>` : ''}
  ${devLink ? `<p class="note"><b>Dev mode:</b> there's no mail server connected on this local copy, so here's your sign-in link directly:<br><a href="${esc(devLink)}">${esc(devLink)}</a></p>` : ''}
  <form method="post" action="/auth/request">
    <label>Your email</label>
    <input type="email" name="email" required placeholder="you@example.com">
    <button class="btn" style="width:100%">Email me my sign-in link</button>
  </form>
  ${devBypass ? `<hr style="margin:20px 0;border:0;border-top:1px solid var(--line)">
  <p style="color:var(--mut);font-size:14px"><b>Demo mode (Whop bypass ON):</b> pick a plan below and have a wander — you'll see exactly what a buyer on that plan sees.</p>
  <form method="post" action="/dev-login">
    <label>Email</label><input type="email" name="email" required placeholder="demo@example.com">
    <label>Plan to demo</label>
    <select name="tier"><option value="starter">Starter — $19 one-time</option><option value="shop" selected>Shop — $39 one-time</option><option value="agency">Agency — $79 one-time</option><option value="">No plan (see the locked screen)</option></select>
    <button class="btn ghost" style="width:100%">Enter demo</button>
  </form>` : ''}
  </div>`;
  return page('Log in', body);
}

export function noAccessPage(user) {
  const body = `<div class="formbox">
  <h2 style="margin-top:0">Nearly there — your plan's not active yet</h2>
  <p style="color:var(--mut)">You're signed in as <b>${esc(user.email)}</b>, but we can't find a Snaplogue purchase under this email yet.</p>
  <p style="color:var(--mut)">Grab a plan on Whop using <b>this same email</b> and your access switches on by itself — no key to type in, nothing to install.</p>
  <a class="btn" href="/#pricing" style="width:100%;text-align:center">See the one-time plans</a>
  <p style="color:var(--mut);font-size:14px;margin-top:16px">Bought with a different email? It happens — just log out and sign back in with that one.</p>
  </div>`;
  return page('Plan not active', body, { user });
}
