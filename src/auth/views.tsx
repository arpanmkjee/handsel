import { en } from '../i18n/en';
import { Field } from '../ui/field';
import { Document, Logo } from '../ui/layout';
import { Thread } from '../ui/thread';

export const SignInPage = ({ error }: { error?: string }) => (
  <Document title={en.signIn.title}>
    <main class="sign-in">
      <Logo />
      <Thread knots={3} />
      <form method="post" action="/sign-in" class="card stack">
        <h1>{en.signIn.heading}</h1>
        <p>{en.signIn.text}</p>
        <Field
          label={en.signIn.key}
          name="key"
          type="password"
          autocomplete="current-password"
          error={error}
          required
        />
        <button type="submit" class="button">
          {en.signIn.submit}
        </button>
      </form>
      <p>
        <a href="/sample">{en.sample.open}</a>
      </p>
    </main>
  </Document>
);
