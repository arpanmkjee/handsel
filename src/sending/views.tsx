import type { Missing } from '../documents/missing';
import { nameOf } from '../documents/templates';
import { directionOf, type Language } from '../i18n/customer';
import { en } from '../i18n/en';
import type { Errors } from '../lib/form';
import type { TemplateNote } from '../library/repository';
import { MAX_NAME } from '../projects/form';
import type { listOtherProjects } from '../projects/repository';
import { LanguageField } from '../projects/views';
import { Field } from '../ui/field';
import { Page } from '../ui/layout';
import type { Person, ProjectThreads } from './repository';
import { hasOldScope, isSent, type State, stateOf, type Thread } from './state';

const t = en.send;
const Script = () => <script type="module" src="/page.js" />;

interface SendProps {
  thread: Thread;
  revision: number;
  scopeRevision: number;
  expiresOn: string;
  today: string;
  missing: Missing[];
  error?: string;
}

export const SendPage = ({ thread, missing, expiresOn, today, error, ...numbers }: SendProps) => {
  const title = t.title((thread.versions[0]?.number ?? 0) + 1);
  const back = `/documents/${thread.id}`;
  return (
    <Page title={title}>
      <form method="post" class="card stack narrow">
        <h1>{title}</h1>
        {missing.length > 0 ? (
          <>
            <h2>{t.missing}</h2>
            <p>{t.missingText}</p>
            <a class="button" href={back}>
              {t.back}
            </a>
          </>
        ) : (
          <>
            <p>
              “{thread.title}”. {t.text}
            </p>
            {error && (
              <p class="error" role="alert">
                {error}
              </p>
            )}
            <input type="hidden" name="revision" value={numbers.revision} />
            <input type="hidden" name="scopeRevision" value={numbers.scopeRevision} />
            <Field
              label={t.expires}
              name="expiresOn"
              type="date"
              value={expiresOn}
              min={today}
              required={thread.action === 'sign'}
            />
            <p class="soft">{t.expiresText}</p>
            <button type="submit" class="button">
              {t.submit}
            </button>
            <p class="soft">{t.submitText}</p>
            <a href={back}>{t.back}</a>
          </>
        )}
      </form>
    </Page>
  );
};

interface ShareProps {
  language: Language;
  thread: Thread;
  letters: { person: Person; text: string }[];
}

export const SharePage = ({ thread, letters, language }: ShareProps) => {
  const title = t.ready(thread.versions[0]?.number ?? 1);
  return (
    <Page title={title} head={<Script />}>
      <div class="stack narrow">
        <h1>{title}</h1>
        <p>{t.readyText}</p>
        {letters.map(({ person, text }) => (
          <section class="card stack">
            <h2>{person.name}</h2>
            <p class="soft">{person.email}</p>
            <textarea
              class="input"
              id={`text-${person.id}`}
              rows={8}
              readonly
              aria-label={person.name}
              lang={language}
              dir={directionOf(language)}
            >
              {text}
            </textarea>
            <button
              type="button"
              class="button"
              data-copy={`text-${person.id}`}
              data-done={t.copied}
            >
              {t.copy}
            </button>
          </section>
        ))}
        <p>
          <a href={`/documents/${thread.id}`}>{t.back}</a>
        </p>
        <details class="decline">
          <summary>{t.withdraw}</summary>
          <form method="post" action={`/documents/${thread.id}/withdraw`} class="stack">
            <p>{t.withdrawText}</p>
            <button type="submit" class="button button-quiet">
              {t.withdraw}
            </button>
          </form>
        </details>
      </div>
    </Page>
  );
};

export const StateMark = ({ state }: { state: State }) => (
  <span class={`state state-${state}`}>{en.states[state]}</span>
);

type OtherProject = Awaited<ReturnType<typeof listOtherProjects>>[number];

/** What somebody does with a document only now and then. */
const MoreFor = ({ thread, others }: { thread: Thread; others: OtherProject[] }) => {
  const p = en.project;
  const address = `/documents/${thread.id}`;
  return (
    <details class="decline">
      <summary aria-label={`${p.more}: ${thread.title || nameOf(thread.template)}`}>
        {p.more}
      </summary>
      <div class="stack">
        {others.length > 0 && (
          <form method="post" action={`${address}/copy`} class="stack">
            <Field label={p.copyTo} name="project" id={`project-${thread.id}`}>
              {others.map(({ id, title, customer }) => (
                <option value={id}>
                  {title}, {customer}
                </option>
              ))}
            </Field>
            <button type="submit" class="button button-quiet">
              {p.copy}
            </button>
          </form>
        )}
        <form method="post" action={`${address}/template`}>
          <button type="submit" class="button button-quiet">
            {p.asTemplate}
          </button>
        </form>
        {thread.versions.length === 0 && (
          <form method="post" action={`${address}/delete`}>
            <button type="submit" class="button button-quiet">
              {p.removeDocument}
            </button>
          </form>
        )}
      </div>
    </details>
  );
};

interface ProjectProps {
  project: ProjectThreads;
  templates: TemplateNote[];
  others: OtherProject[];
  canSendEmail: boolean;
  links: Record<string, string>;
  today: string;
  fields?: { name: string; email: string };
  errors?: Errors<'name' | 'email'>;
}

export const ProjectPage = ({
  project,
  templates,
  others,
  canSendEmail,
  links,
  today,
  fields,
  errors = {},
}: ProjectProps) => {
  const p = en.project;
  return (
    <Page title={project.title} head={<Script />}>
      <div class="page-head">
        <div>
          <h1>{project.title}</h1>
          <p class="soft">{project.customer}</p>
        </div>
      </div>
      <section class="card stack">
        <h2>{p.documents}</h2>
        <ul class="rows">
          {project.threads.map((thread) => {
            const [newest] = thread.versions;
            return (
              <li>
                <a href={`/documents/${thread.id}`}>
                  <strong>{thread.title || nameOf(thread.template)}</strong>
                </a>
                <span class="soft">
                  {nameOf(thread.template)}
                  {newest && `, ${p.version(newest.number)}`}
                </span>
                <StateMark state={stateOf(thread, today)} />
                {newest && !thread.agreement && !isSent(thread) && (
                  <span class="rows-note">{hasOldScope(thread) ? p.oldScope : p.unsent}</span>
                )}
                <MoreFor thread={thread} others={others} />
              </li>
            );
          })}
        </ul>
        <details>
          <summary>{p.addDocument}</summary>
          <form method="post" action={`/projects/${project.id}/documents`} class="stack">
            <Field label={p.template} name="template">
              {templates.map(({ key, name }) => (
                <option value={key}>{name || en.library.noName}</option>
              ))}
            </Field>
            <button type="submit" class="button">
              {p.addDocument}
            </button>
          </form>
        </details>
      </section>
      <section class="card stack">
        <h2>{p.page}</h2>
        <form method="post" action={`/projects/${project.id}/page`} class="stack">
          <LanguageField language={project.language} />
          <label class="check">
            <input
              type="checkbox"
              name="asksCode"
              value="yes"
              checked={project.asksCode}
              disabled={!canSendEmail}
              aria-describedby="code-text"
            />
            {p.asksCode}
          </label>
          <p class="soft" id="code-text">
            {canSendEmail ? p.codeText : p.noEmail}
          </p>
          <button type="submit" class="button button-quiet">
            {p.savePage}
          </button>
        </form>
      </section>
      <section class="card stack">
        <h2>{p.people}</h2>
        <p class="soft">{p.peopleText}</p>
        <ul class="rows">
          {project.people.map((person) => (
            <li>
              <strong>{person.name}</strong>
              <span class="soft">{person.email}</span>
              <Field
                label={p.link}
                name={`link-${person.id}`}
                id={`link-${person.id}`}
                value={links[person.id]}
                readonly
              />
              <button
                type="button"
                class="button button-quiet"
                data-copy={`link-${person.id}`}
                data-done={t.copied}
              >
                {p.copyLink}
              </button>
              <details class="decline">
                <summary>{p.replaceLink}</summary>
                <form method="post" action={`/people/${person.id}/link`} class="stack">
                  <p>{p.replaceText}</p>
                  <button type="submit" class="button button-quiet">
                    {p.replaceLink}
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
        <details open={!!fields}>
          <summary>{p.addPerson}</summary>
          <form method="post" action={`/projects/${project.id}/people`} class="stack">
            <Field
              label={p.name}
              name="name"
              value={fields?.name}
              error={errors.name}
              maxlength={MAX_NAME}
              required
            />
            <Field
              label={p.email}
              name="email"
              type="email"
              value={fields?.email}
              error={errors.email}
              required
            />
            <button type="submit" class="button">
              {p.addPerson}
            </button>
          </form>
        </details>
      </section>
      <details class="decline">
        <summary>{p.remove}</summary>
        <form method="post" action={`/projects/${project.id}/delete`} class="stack">
          <p>{p.removeText}</p>
          <button type="submit" class="button button-quiet">
            {p.removeButton}
          </button>
        </form>
      </details>
    </Page>
  );
};
