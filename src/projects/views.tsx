import { nameOf } from '../documents/templates';
import { LANGUAGES } from '../i18n/customer';
import { en } from '../i18n/en';
import type { Errors } from '../lib/form';
import { CURRENCIES } from '../lib/money';
import type { TemplateNote } from '../library/repository';
import { StateMark } from '../sending/views';
import { Field } from '../ui/field';
import { Page } from '../ui/layout';
import { MAX_NAME, type ProjectFields } from './form';
import type { Project } from './repository';

const t = en.projects;

export const ProjectsPage = ({ projects }: { projects: Project[] }) => (
  <Page title={t.title}>
    <div class="page-head">
      <h1>{t.title}</h1>
      <a href="/projects/new" class="button">
        {t.create}
      </a>
    </div>
    {projects.length === 0 ? (
      <>
        <p>{t.empty}</p>
        <p>
          <a href="/sample">{en.sample.open}</a>
        </p>
      </>
    ) : (
      <ul class="projects">
        {projects.map((project) => (
          <li class="card">
            <h2>
              <a href={`/projects/${project.id}`}>{project.title}</a>
            </h2>
            <p class="soft">{project.customer}</p>
            <ul class="rows">
              {project.documents.map((document) => (
                <li>
                  <a href={`/documents/${document.id}`}>
                    <strong>{nameOf(document.template)}</strong>
                  </a>
                  <StateMark state={document.state} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    )}
  </Page>
);

interface NewProjectProps {
  fields: ProjectFields;
  errors?: Errors<keyof ProjectFields>;
  templates: TemplateNote[];
  /** The keys of the templates that are on. */
  chosen: string[];
}

export const LanguageField = ({ language }: { language: string }) => (
  <Field label={t.language} name="language">
    {Object.entries(LANGUAGES).map(([key, name]) => (
      <option value={key} selected={key === language}>
        {name}
      </option>
    ))}
  </Field>
);

export const TemplateChoice = ({
  templates,
  chosen,
  legend,
}: Pick<NewProjectProps, 'templates' | 'chosen'> & { legend: string }) => (
  <fieldset class="choice-list">
    <legend>{legend}</legend>
    {templates.map(({ key, name }) => (
      <label class="check">
        <input type="checkbox" name="template" value={key} checked={chosen.includes(key)} />
        {name || en.library.noName}
      </label>
    ))}
  </fieldset>
);

export const NewProjectPage = ({ fields, errors = {}, templates, chosen }: NewProjectProps) => (
  <Page title={t.create}>
    <form method="post" action="/projects" class="card stack narrow">
      <h1>{t.createTitle}</h1>
      <Field
        label={t.customer}
        name="customer"
        value={fields.customer}
        error={errors.customer}
        maxlength={MAX_NAME}
        required
      />
      <Field
        label={t.projectTitle}
        name="title"
        value={fields.title}
        error={errors.title}
        maxlength={MAX_NAME}
        required
      />
      <Field
        label={t.person}
        name="name"
        value={fields.name}
        error={errors.name}
        maxlength={MAX_NAME}
        required
      />
      <Field
        label={t.email}
        name="email"
        type="email"
        value={fields.email}
        error={errors.email}
        required
      />
      <Field label={t.currency} name="currency" error={errors.currency}>
        {CURRENCIES.map((currency) => (
          <option value={currency} selected={currency === fields.currency}>
            {currency}
          </option>
        ))}
      </Field>
      <LanguageField language={fields.language} />
      <details open={chosen.join() !== 'proposal'}>
        <summary>{t.moreDocuments}</summary>
        <TemplateChoice templates={templates} chosen={chosen} legend={t.whichDocuments} />
      </details>
      <button type="submit" class="button">
        {t.submit}
      </button>
    </form>
  </Page>
);
