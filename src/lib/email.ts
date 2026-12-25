import type { Bindings } from '../env';

interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Handsel sends emails only with a key and an address of the freelancer. */
export const canSendEmail = ({ RESEND_API_KEY, EMAIL_FROM }: Bindings) =>
  !!RESEND_API_KEY && !!EMAIL_FROM;

/** False when the email did not leave. The log says why. */
export async function sendEmail(env: Bindings, { to, subject, text }: Email): Promise<boolean> {
  if (!canSendEmail(env)) return false;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text }),
    });
    if (!response.ok) throw new Error(`Resend answered with status ${response.status}.`);
    return true;
  } catch (cause) {
    // Never the subject, because it can contain a code.
    console.error('An email was not sent.', cause);
    return false;
  }
}

/**
 * Tells the freelancer about something new. It is optional, and the project
 * list always shows what is new.
 */
export async function tellFreelancer(env: Bindings, email: Omit<Email, 'to'>): Promise<void> {
  if (env.FREELANCER_EMAIL) await sendEmail(env, { to: env.FREELANCER_EMAIL, ...email });
}
