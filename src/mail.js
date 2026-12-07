// Transactional email via Brevo — magic-link sign-in emails.
// If BREVO_API_KEY is not set, nothing is sent and callers keep the old
// behaviour (dev mode shows the link on screen; production only logs it).
// Sending NEVER throws: a mail failure must not break the login flow.
import { config } from './config.js';

export const mailConfigured = () => !!config.brevoApiKey;

const escHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The sign-in email itself — plain, human wording, matching the app's voice.
export function magicLinkEmail(link) {
  const subject = 'Your Snaplogue sign-in link';
  const textContent = [
    'Hi,',
    '',
    "Here's your sign-in link for Snaplogue:",
    '',
    link,
    '',
    "Tap it and you're straight in — no password to remember. It works for the next 15 minutes, and it can only be used once.",
    '',
    "Didn't ask for this? Just ignore this email. Nothing happens unless the link is opened.",
    '',
    '— Snaplogue',
  ].join('\n');
  const safe = escHtml(link);
  const htmlContent = `<div style="font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#12211a;line-height:1.55;max-width:520px">
  <p>Hi,</p>
  <p>Here's your sign-in link for Snaplogue:</p>
  <p style="margin:22px 0"><a href="${safe}" style="display:inline-block;background:#0e7a3d;color:#ffffff;padding:12px 22px;border-radius:10px;font-weight:700;text-decoration:none">Sign in to Snaplogue</a></p>
  <p style="font-size:14px">Or copy this link into your browser:<br><a href="${safe}">${safe}</a></p>
  <p>Tap it and you're straight in — no password to remember. It works for the next 15 minutes, and it can only be used once.</p>
  <p style="color:#5a6b62;font-size:14px">Didn't ask for this? Just ignore this email. Nothing happens unless the link is opened.</p>
  <p>— Snaplogue</p>
</div>`;
  return { subject, textContent, htmlContent };
}

// Send the sign-in email to `to`. Returns { sent } — never throws.
export async function sendMagicLinkEmail(to, link) {
  if (!mailConfigured()) return { sent: false, reason: 'not-configured' };
  const { subject, textContent, htmlContent } = magicLinkEmail(link);
  try {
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
    console.log(`[mail] sign-in link emailed to ${to}`);
    return { sent: true };
  } catch (e) {
    console.error(`[mail] Brevo send to ${to} failed: ${e?.name === 'TimeoutError' ? 'timed out after 8s' : e?.message || e}`);
    return { sent: false, reason: 'error' };
  }
}
