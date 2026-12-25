import type { Bindings } from '../env';

interface Email {
  subject: string;
  text: string;
}

/**
 * Tells the freelancer about something new. It is optional: without the three
 * values it does nothing, and the project list still shows what is new.
 */
export async function tellFreelancer(env: Bindings, { subject, text }: Email): Promise<void> {
  const { RESEND_API_KEY, EMAIL_FROM, FREELANCER_EMAIL } = env;
  if (!RESEND_API_KEY || !EMAIL_FROM || !FREELANCER_EMAIL) return;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: EMAIL_FROM, to: FREELANCER_EMAIL, subject, text }),
    });
    if (!response.ok) throw new Error(`Resend answered with status ${response.status}.`);
  } catch (cause) {
    // The comment or the agreement is saved, so the customer sees no error.
    console.error(`This email was not sent: ${subject}`, cause);
  }
}
