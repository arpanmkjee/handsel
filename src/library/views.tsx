import { en } from '../i18n/en';
import type { Errors } from '../lib/form';
import { MAX_NAME } from '../projects/form';
import { TemplateChoice } from '../projects/views';
import { Field } from '../ui/field';
import { Page } from '../ui/layout';
import { MAX_TERMS, OWN_COLOR } from './form';
import type { SavedPart } from './parts';
import type { TemplateNote } from './repository';
import type { Settings } from './settings';

const t = en.settings;
const l = en.library;

interface Props {
  settings: Omit<Settings, 'hasLogo'> & { hasLogo?: boolean };
  templates: TemplateNote[];
  parts: SavedPart[];
  errors?: Errors<'name' | 'color' | 'terms' | 'logo'>;
  isSaved?: boolean;
}

const Remove = ({ id, name }: { id: string; name: string }) => (
  <details class="decline">
    <summary aria-label={`${l.remove}: ${name}`}>{l.remove}</summary>
    <form method="post" action={`/library/${id}/delete`} class="stack">
      <p>{l.removeText}</p>
      <button type="submit" class="button button-quiet">
        {l.removeButton}
      </button>
    </form>
  </details>
);

/** Ours have a short name as their key, and the freelancer's have an id. */
const isOwn = ({ key }: TemplateNote) => key.length === 36;

export const SettingsPage = ({ settings, templates, parts, errors = {}, isSaved }: Props) => (
  <Page title={t.title}>
    <div class="page-head">
      <h1>{t.title}</h1>
    </div>
    <form method="post" action="/settings" enctype="multipart/form-data" class="card stack narrow">
      <h2>{t.look}</h2>
      <p class="soft">{t.lookText}</p>
      {isSaved && <p role="status">{t.saved}</p>}
      <Field
        label={t.name}
        name="name"
        value={settings.name}
        error={errors.name}
        maxlength={MAX_NAME}
        required
      />
      <Field
        label={t.color}
        name="color"
        type="color"
        value={settings.color || OWN_COLOR}
        error={errors.color}
      />
      {settings.hasLogo && (
        <>
          <img class="logo-now" src="/logo" alt={t.logoNow} />
          <label class="check">
            <input type="checkbox" name="removeLogo" value="yes" />
            {t.removeLogo}
          </label>
        </>
      )}
      <Field
        label={t.logo}
        name="logo"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        error={errors.logo}
      />
      <h2>{t.start}</h2>
      <TemplateChoice templates={templates} chosen={settings.templates} legend={t.templates} />
      <div class="field">
        <label>
          <span>{t.terms}</span>
          <textarea
            class="input"
            name="terms"
            rows={6}
            maxlength={MAX_TERMS}
            aria-describedby="terms-text"
          >
            {settings.terms}
          </textarea>
        </label>
        <p class="soft" id="terms-text">
          {errors.terms ?? t.termsText}
        </p>
      </div>
      <button type="submit" class="button">
        {t.submit}
      </button>
    </form>
    <section class="card stack narrow" id="library">
      <h2>{l.templates}</h2>
      <p class="soft">{l.templatesText}</p>
      <ul class="rows">
        {templates.filter(isOwn).map(({ key, name }) => (
          <li>
            <a href={`/templates/${key}`}>
              <strong>{name || l.noName}</strong>
            </a>
            <Remove id={key} name={name || l.noName} />
          </li>
        ))}
      </ul>
      <form method="post" action="/templates" class="stack">
        <Field label={l.from} name="from">
          <option value="">{l.empty}</option>
          {templates.map(({ key, name }) => (
            <option value={key}>{name || l.noName}</option>
          ))}
        </Field>
        <button type="submit" class="button button-quiet">
          {l.create}
        </button>
      </form>
    </section>
    <section class="card stack narrow">
      <h2>{l.parts}</h2>
      <p class="soft">{l.partsText}</p>
      {parts.length > 0 && (
        <ul class="rows">
          {parts.map(({ id, name }) => (
            <li>
              <strong>{name}</strong>
              <Remove id={id} name={name} />
            </li>
          ))}
        </ul>
      )}
    </section>
  </Page>
);
