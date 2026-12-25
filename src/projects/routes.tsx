import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { dateIn } from '../lib/days';
import { findTemplate, listTemplates } from '../library/repository';
import { readSettings } from '../library/settings';
import { render } from '../ui/render';
import { EMPTY, readProject } from './form';
import { createProject, listProjects } from './repository';
import { NewProjectPage, ProjectsPage } from './views';

export const projectRoutes = new Hono<AppEnv>();

projectRoutes.get('/', (c) => c.redirect('/projects', 303));

projectRoutes.get('/projects', async (c) =>
  render(c, <ProjectsPage projects={await listProjects(c.env.DB, dateIn(c.env.TIME_ZONE))} />),
);

projectRoutes.get('/projects/new', async (c) => {
  const [templates, settings] = await Promise.all([listTemplates(c.env.DB), readSettings(c.env)]);
  return render(
    c,
    <NewProjectPage fields={EMPTY} templates={templates} chosen={settings.templates} />,
  );
});

projectRoutes.post('/projects', async (c) => {
  const { fields, parsed, templates: wanted } = await readProject(c);
  // A project without any document has nothing to open.
  const chosen = wanted.length > 0 ? wanted : ['proposal'];
  if (!parsed.ok) {
    const templates = await listTemplates(c.env.DB);
    return render(
      c,
      <NewProjectPage
        fields={fields}
        errors={parsed.errors}
        templates={templates}
        chosen={chosen}
      />,
      422,
    );
  }
  const { currency, language = 'en' } = parsed.value;
  const { terms } = await readSettings(c.env);
  const found = await Promise.all(
    chosen.map((key) => findTemplate(c.env.DB, key, { terms, currency, language })),
  );
  // Another tab can delete a template in the meantime.
  const starts = found.filter((start) => start !== null);
  const { documentId } = await createProject(
    c.env.DB,
    parsed.value,
    starts.length > 0 ? starts : undefined,
  );
  return c.redirect(`/documents/${documentId}`, 303);
});
