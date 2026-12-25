import { raw } from 'hono/html';
import { directionOf } from '../i18n/customer';
import { en } from '../i18n/en';
import { MAX_NAME } from '../projects/form';
import { Document, Logo } from '../ui/layout';
import type { EditorData } from './document';
import { nameOf } from './templates';

const t = en.editor;

/** JSON inside a page. "<" could end the script element, so it is written as a code. */
const pageData = (value: unknown) => raw(JSON.stringify(value).replaceAll('<', '\\u003c'));

/** The name at the top, when it is not the name of the customer. */
const NAME: Partial<Record<EditorData['mode'], string>> = {
  template: en.template.name,
  sample: en.sample.name,
};

/** Where the name at the top goes. */
const BACK: Record<EditorData['mode'], (data: EditorData) => string> = {
  document: ({ projectId }) => `/projects/${projectId}`,
  template: () => '/settings#library',
  sample: () => '/sample',
};

/** The frame of the editor. The script in public/editor.js brings it to life. */
export const EditorPage = ({ document }: { document: EditorData }) => {
  const language = { lang: document.language, dir: directionOf(document.language) };
  const isDocument = document.mode === 'document';
  const isTemplate = document.mode === 'template';
  const kind = isTemplate ? en.template.name : nameOf(document.template);
  const titleLabel = isTemplate ? en.template.title : t.title;
  return (
    <Document
      title={document.title || kind}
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
          <a href={BACK[document.mode](document)}>
            <strong>{NAME[document.mode] ?? document.customer}</strong>
          </a>
          <span>
            {isDocument && `${en.states[document.state]} · `}
            <span id="state" role="status">
              {t.states.saved}
            </span>
          </span>
        </p>
        <button type="button" id="undo" class="button button-top" disabled>
          {t.undo}
        </button>
        {isTemplate ? (
          <a id="done" class="button button-main" href="/settings#library">
            {en.template.done}
          </a>
        ) : (
          <>
            <a id="view" class="button button-top" href={`${document.address}/preview`}>
              {t.view}
            </a>
            <button type="button" id="missing" class="button button-main" />
          </>
        )}
      </header>
      <main class="desk">
        <div class="paper card">
          <noscript>
            <p class="error">{t.noScript}</p>
          </noscript>
          <h1 class="visually-hidden">{kind}</h1>
          <textarea
            id="title"
            {...language}
            rows={1}
            maxlength={MAX_NAME}
            aria-label={titleLabel}
            placeholder={titleLabel}
          >
            {document.title}
          </textarea>
          <div id="text" {...language} />
          <p class="choices paper-end">
            <button type="button" id="insert" class="button button-quiet">
              {t.insert.button}
            </button>
            <button type="button" id="draft" class="button button-quiet">
              {isTemplate ? en.template.tryIt : t.side.draft}
            </button>
          </p>
        </div>
        <aside id="side" aria-label={t.side.label} />
        <p id="announce" role="status" class="visually-hidden" />
      </main>
    </Document>
  );
};
