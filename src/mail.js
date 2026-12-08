// Transactional email — magic-link sign-in emails.
//
// Providers sit behind ONE interface (sendMagicLinkEmail) and whichever is
// configured is used, Mailjet first:
//  - Mailjet (MAILJET_API_KEY + MAILJET_SECRET_KEY): free plan (6,000 emails
//    a month, 200 a day, no card). Activation needs NO domain and NO
//    organisation address: add bhai.urdu.a1@gmail.com under Mailjet's
//    "Sender addresses", click the validation link Mailjet emails to that
//    inbox, and the account can send from it.
//  - Brevo (BREVO_API_KEY): kept as a fallback if those keys are ever set.
// If NEITHER is configured, nothing is sent and the caller MUST say so —
// the sign-in page never claims an email is on its way when it isn't.
// Sending NEVER throws: a mail failure must not break the login flow.
import { config } from './config.js';

export const mailProvider = () =>
  (config.mailjetApiKey && config.mailjetSecretKey) ? 'mailjet'
    : config.brevoApiKey ? 'brevo'
      : null;
export const mailConfigured = () => mailProvider() !== null;

const escHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The sign-in email itself — wording verbatim from the copy deck (§6).
export function magicLinkEmail(link) {
  const subject = 'Your Snaplogue sign-in link';
  const textContent = [
    'Hi,',
    '',
    'Here is your sign-in link for Snaplogue:',
    '',
    link,
    '',
    'Tap it and you are in — no password to remember. The link works for the next 15 minutes, and it can only be used once. If it expires, just request a new one on the sign-in page.',
    '',
    'Did not ask for this? Ignore this email. Nothing happens unless the link is opened.',
    '',
    '— Snaplogue',
  ].join('\n');
  const safe = escHtml(link);
  const htmlContent = `<div style="font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#12211a;line-height:1.55;max-width:520px">
  <p>Hi,</p>
  <p>Here is your sign-in link for Snaplogue:</p>
  <p style="margin:22px 0"><a href="${safe}" style="display:inline-block;background:#009555;color:#ffffff;padding:12px 22px;border-radius:10px;font-weight:700;text-decoration:none">Sign in to Snaplogue</a></p>
  <p style="font-size:14px">Or copy this link into your browser:<br><a href="${safe}">${safe}</a></p>
  <p>Tap it and you are in — no password to remember. The link works for the next 15 minutes, and it can only be used once. If it expires, just request a new one on the sign-in page.</p>
  <p style="color:#5a6b62;font-size:14px">Did not ask for this? Ignore this email. Nothing happens unless the link is opened.</p>
  <p>— Snaplogue</p>
</div>`;
  return { subject, textContent, htmlContent };
}

async function sendViaMailjet(to, { subject, textContent, htmlContent }) {
  const auth = Buffer.from(`${config.mailjetApiKey}:${config.mailjetSecretKey}`).toString('base64');
  const res = await fetch(config.mailjetApiUrl, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      Messages: [{
        From: { Email: config.mailFrom, Name: 'Snaplogue' },
        To: [{ Email: to }],
        Subject: subject,
        TextPart: textContent,
        HTMLPart: htmlContent,
      }],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error(`[mail] Mailjet send to ${to} failed: HTTP ${res.status} ${detail.slice(0, 200)}`);
    return { sent: false, reason: `mailjet-${res.status}` };
  }
  // Mailjet answers 200 with a per-message status; "error" there means the
  // message was refused (e.g. sender not validated yet) despite the 200.
  const data = await res.json().catch(() => null);
  const status = data?.Messages?.[0]?.Status;
  if (status && status !== 'success') {
    console.error(`[mail] Mailjet send to ${to} refused: status=${status}`);
    return { sent: false, reason: `mailjet-${status}` };
  }
  return { sent: true };
}

async function sendViaBrevo(to, { subject, textContent, htmlContent }) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': config.brevoApiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { email: config.mailFrom, name: 'Snaplogue' },
      to: [{ email: to }],
      subject,
      htmlContent,
      textContent,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error(`[mail] Brevo send to ${to} failed: HTTP ${res.status} ${detail.slice(0, 200)}`);
    return { sent: false, reason: `brevo-${res.status}` };
  }
  return { sent: true };
}

// Send the sign-in email to `to`. Returns { sent, reason? } — never throws.
export async function sendMagicLinkEmail(to, link) {
  const provider = mailProvider();
  if (!provider) return { sent: false, reason: 'not-configured' };
  const message = magicLinkEmail(link);
  try {
    const out = provider === 'mailjet' ? await sendViaMailjet(to, message) : await sendViaBrevo(to, message);
    if (out.sent) console.log(`[mail] sign-in link emailed to ${to} via ${provider}`);
    return out;
  } catch (e) {
    console.error(`[mail] ${provider} send to ${to} failed: ${e?.name === 'TimeoutError' ? 'timed out after 8s' : e?.message || e}`);
    return { sent: false, reason: 'error' };
  }
}
