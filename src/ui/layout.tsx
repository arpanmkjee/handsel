import type { Child } from 'hono/jsx';
import { en } from '../i18n/en';

interface DocumentProps {
  title: string;
  /** Scripts of the page. */
  head?: Child;
  children: Child;
}

export const Document = ({ title, head, children }: DocumentProps) => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{`${title} · Handsel`}</title>
      <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      <link rel="stylesheet" href="/styles.css" />
      <link rel="stylesheet" href="/brand.css" />
      <meta name="robots" content="noindex" />
      {head}
    </head>
    <body>{children}</body>
  </html>
);

export const Logo = () => (
  <a href="/projects" class="logo">
    Handsel
  </a>
);

/** The frame around the pages of the freelancer, except the editor. */
export const Page = ({ title, head, children }: DocumentProps) => (
  <Document title={title} head={head}>
    <a href="#main" class="skip-link">
      {en.frame.skip}
    </a>
    <header class="top">
      <Logo />
      <form method="post" action="/sign-out" class="choices">
        <a href="/settings" class="button button-top">
          {en.frame.settings}
        </a>
        <button type="submit" class="button button-top">
          {en.frame.signOut}
        </button>
      </form>
    </header>
    <main id="main" class="wrap page">
      {children}
    </main>
  </Document>
);

interface MessageProps {
  title: string;
  text: string;
  /** False shows no link. */
  link?: { href: string; text: string } | false;
}

const TO_PROJECTS = { href: '/projects', text: en.frame.toProjects };

export const MessagePage = ({ title, text, link = TO_PROJECTS }: MessageProps) => (
  <Document title={title}>
    <main class="wrap page">
      <h1>{title}</h1>
      <p>{text}</p>
      {link && (
        <p>
          <a href={link.href}>{link.text}</a>
        </p>
      )}
    </main>
  </Document>
);
