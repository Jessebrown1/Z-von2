// Sends transactional email through Resend (https://resend.com) using its
// HTTP API, so no extra package is needed. Configure in server/.env:
//   RESEND_API_KEY=re_...
//   EMAIL_FROM="Jesse Brown <hello@yourdomain.com>"   (a sender on a domain you verified in Resend)
// Without a key, development prints the email to the server terminal
// instead, so the reset flow can still be tested locally.
const isProduction = process.env.NODE_ENV === 'production';

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail({ to, subject, html, text }) {
  if (!isEmailConfigured()) {
    if (!isProduction) {
      console.log(`\n✉  [email not configured — printing instead]\n   To: ${to}\n   Subject: ${subject}\n\n${text}\n`);
      return { sent: false, logged: true };
    }
    console.error('RESEND_API_KEY is not set: could not send email to', to);
    return { sent: false };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'Jesse Brown <onboarding@resend.dev>',
      to: [to],
      subject,
      html,
      text,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error(`Email to ${to} failed (${res.status}): ${detail}`);
    return { sent: false };
  }
  return { sent: true };
}
