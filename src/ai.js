// AI product-copy writer.
//  - 'gemini' mode: Gemini free-tier vision API (key from env) reads the photos
//    and returns {title, description, category, suggestedPrice} as JSON.
//  - 'mock' mode: deterministic, realistic sample outputs (hashed from the
//    image bytes + chosen language) so the ENTIRE flow demos with no key.
// A failed Gemini call falls back to mock output rather than breaking the flow.
import { createHash } from 'node:crypto';
import { config } from './config.js';

// Three realistic shop archetypes used by mock mode (EN / Urdu / Roman Urdu).
const SAMPLES = [
  {
    en: { title: 'Hand-Embroidered Lawn Kurti — Maroon, 3-Piece', category: 'Women / Kurtis',
      description: 'Premium lawn kurti with delicate hand embroidery on the neckline and sleeves. Breathable summer fabric, stitched to a tailored fit. Includes matching trouser and chiffon dupatta. Easy to wash, colour stays bright.' },
    ur: { title: 'ہاتھ کی کڑھائی والی لان کرتی — میرون، 3 پیس', category: 'خواتین / کرتیاں',
      description: 'گلّے اور آستینوں پر نفیس ہاتھ کی کڑھائی والی اعلیٰ کوالٹی لان کرتی۔ گرمیوں کے لیے ہوا دار کپڑا، عمدہ سلائی۔ ساتھ میچنگ ٹراؤزر اور شفون دوپٹہ۔ دھونے میں آسان، رنگ پکا رہتا ہے۔' },
    roman: { title: 'Haath ki Karhai wali Lawn Kurti — Maroon, 3-Piece', category: 'Women / Kurtis',
      description: 'Premium lawn kurti, gallay aur aasteenon par khoobsurat haath ki karhai. Garmiyon ke liye halka aur hawa-daar kapra, perfect stitching. Saath matching trouser aur chiffon dupatta. Dhone mein aasan, rang pakka rehta hai.' },
    es: { title: 'Kurti de césped bordada a mano — Burdeos, conjunto de 3 piezas', category: 'Mujer / Kurtis',
      description: 'Kurti de césped premium con delicado bordado a mano en el cuello y las mangas. Tejido ligero y transpirable para el verano, con un corte impecable. Incluye pantalón a juego y dupatta de gasa. Fácil de lavar, el color se mantiene.' },
    price: 3450,
  },
  {
    en: { title: 'Belgian Chocolate Fudge Cake — 2 lbs, Made to Order', category: 'Bakery / Cakes',
      description: 'Rich Belgian chocolate fudge cake, baked fresh on order. Moist sponge, glossy ganache, serves 8–10. Eggless option available. Order 24 hours ahead; same-day delivery inside the city.' },
    ur: { title: 'بیلجیئن چاکلیٹ فج کیک — 2 پاؤنڈ، آرڈر پر تیار', category: 'بیکری / کیک',
      description: 'مزیدار بیلجیئن چاکلیٹ فج کیک، آرڈر پر تازہ تیار۔ نرم سپنج، چمکدار گناش، 8 سے 10 افراد کے لیے کافی۔ بغیر انڈے کا آپشن بھی موجود۔ 24 گھنٹے پہلے آرڈر کریں، شہر میں اسی دن ڈیلیوری۔' },
    roman: { title: 'Belgian Chocolate Fudge Cake — 2 lbs, Order par Tayyar', category: 'Bakery / Cakes',
      description: 'Mazaydaar Belgian chocolate fudge cake, order par fresh tayyar. Naram sponge, chamakdaar ganache, 8–10 logon ke liye kaafi. Eggless option bhi available hai. 24 ghante pehle order karein, sheher mein same-day delivery.' },
    es: { title: 'Tarta de chocolate belga — 900 g, hecha por encargo', category: 'Repostería / Tartas',
      description: 'Rica tarta de chocolate belga, horneada fresca por encargo. Bizcocho esponjoso y ganache brillante, para 8–10 personas. Opción sin huevo disponible. Pide con 24 horas de antelación; entrega el mismo día en la ciudad.' },
    price: 2800,
  },
  {
    en: { title: 'Matte Lipstick Set — 6 Everyday Shades, Long-Lasting', category: 'Beauty / Makeup',
      description: 'Six wearable matte shades from nude to deep red. Smooth one-swipe colour that lasts 8+ hours without drying. Vitamin-E enriched, cruelty-free. Suits all skin tones.' },
    ur: { title: 'میٹ لپ اسٹک سیٹ — 6 روزمرہ شیڈز، دیرپا', category: 'بیوٹی / میک اپ',
      description: 'نیوڈ سے گہرے سرخ تک 6 خوبصورت میٹ شیڈز۔ ایک ہی کوٹ میں مکمل رنگ، 8 گھنٹے سے زیادہ دیرپا اور ہونٹ خشک نہیں ہوتے۔ وٹامن ای سے بھرپور، کرولٹی فری۔ ہر رنگت پر جچتے ہیں۔' },
    roman: { title: 'Matte Lipstick Set — 6 Roz-marra Shades, Der-pa', category: 'Beauty / Makeup',
      description: 'Nude se gehre surkh tak 6 khoobsurat matte shades. Ek hi coat mein full rang, 8 ghante se zyada der-pa aur hont khushk nahi hote. Vitamin E se bharpoor, cruelty-free. Har skin tone par jachte hain.' },
    es: { title: 'Set de labiales mate — 6 tonos para cada día, larga duración', category: 'Belleza / Maquillaje',
      description: 'Seis tonos mate ponibles, del nude al rojo intenso. Color suave de una sola pasada que dura más de 8 horas sin resecar. Enriquecido con vitamina E, sin crueldad animal. Favorece a todos los tonos de piel.' },
    price: 1499,
  },
];

function mockDraft({ images = [], language = 'en', hint = '' }) {
  const seed = createHash('sha256')
    .update(images.map((i) => i.data || '').join('|') + '|' + hint)
    .digest();
  const s = SAMPLES[seed[0] % SAMPLES.length];
  const lang = ['en', 'ur', 'roman', 'es'].includes(language) ? language : 'en';
  const base = s[lang];
  return {
    title: hint ? `${base.title}` : base.title,
    description: base.description,
    category: base.category,
    suggestedPrice: s.price,
    source: 'mock',
  };
}

const PROMPT = (language, hint) => `You are the catalogue writer for a small South Asian shop selling on WhatsApp.
Look at the product photo(s) and write the catalogue entry.
Language for title+description: ${language === 'ur' ? 'Urdu (Urdu script)' : language === 'roman' ? 'Roman Urdu (Urdu written in Latin letters, the way Pakistanis type on WhatsApp)' : language === 'es' ? 'Spanish' : 'English (default — write in clear, natural English for an international customer)'}
${hint ? `Seller's note about the product: ${hint}` : ''}
Reply with ONLY a JSON object: {"title": "...", "description": "...", "category": "...", "suggestedPrice": number-or-null}
Title: specific, searchable, under 70 characters. Description: 2-3 honest sentences, benefits first, no invented brand names, no fake claims. Category: like "Women / Kurtis". suggestedPrice: a fair local market price if you can judge it, else null.`;

async function geminiDraft({ images, language, hint }) {
  const parts = [{ text: PROMPT(language, hint) }];
  for (const img of images.slice(0, 3)) {
    parts.push({ inline_data: { mime_type: img.mime || 'image/jpeg', data: img.data } });
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent?key=${config.geminiApiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
    }),
  });
  if (!res.ok) throw new Error(`gemini-${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  const parsed = JSON.parse(text);
  return {
    title: String(parsed.title || '').slice(0, 120),
    description: String(parsed.description || ''),
    category: String(parsed.category || ''),
    suggestedPrice: typeof parsed.suggestedPrice === 'number' ? parsed.suggestedPrice : null,
    source: 'gemini',
  };
}

export async function draftProductCopy(input) {
  if (config.aiMode === 'gemini' && config.geminiApiKey && input.images?.length) {
    try { return await geminiDraft(input); }
    catch (e) { console.error('[ai] gemini failed, falling back to mock:', e.message); }
  }
  return mockDraft(input);
}
export const aiMode = () => (config.aiMode === 'gemini' && config.geminiApiKey ? 'gemini' : 'mock');
