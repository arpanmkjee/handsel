import { raw } from 'hono/html';
import { en } from '../i18n/en';
import { MAX_NAME } from '../projects/form';
import { Document, Logo } from '../ui/layout';
import type { OpenDocument } from './document';

const t = en.editor;

/** JSON inside a page. "<" could end the script element, so it is written as a code. */
const pageData = (value: unknown) => raw(JSON.stringify(value).replaceAll('<', '\\u003c'));

/** The frame of the editor. The script in public/editor.js brings it to life. */
export const EditorPage = ({ document }: { document: OpenDocument }) => (
  <Document
    title={document.title || en.projects.templates[document.template] || t.title}
    head={
      <>
        <script type="application/json" id="document">
          {pageData(document)}
        </script>
        <script type="module" src="/editor.js" />
      </>
    }
  >
    <header class="top">
      <Logo />
      <p class="top-state">
        <strong>{document.customer}</strong>
        <span id="state" role="status">
          {t.states.saved}
        </span>
      </p>
      <button type="button" id="undo" class="button button-top" disabled>
        {t.undo}
      </button>
      <button type="button" id="missing" class="button button-main" />
    </header>
    <main class="desk">
      <div class="paper card">
        <noscript>
          <p class="error">{t.noScript}</p>
        </noscript>
        <h1 class="visually-hidden">{en.projects.templates[document.template] ?? t.title}</h1>
        <textarea
          id="title"
          rows={1}
          maxlength={MAX_NAME}
          aria-label={t.title}
          placeholder={t.title}
        >
          {document.title}
        </textarea>
        <div id="text" />
        <button type="button" id="insert" class="button button-quiet">
          {t.insert.button}
        </button>
      </div>
      <aside id="side" aria-label={t.side.label} />
      <p id="announce" role="status" class="visually-hidden" />
    </main>
  </Document>
);
