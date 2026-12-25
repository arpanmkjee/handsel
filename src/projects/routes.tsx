import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { dateIn } from '../lib/days';
import { render } from '../ui/render';
import { EMPTY, readProject } from './form';
import { createProject, listProjects } from './repository';
import { NewProjectPage, ProjectsPage } from './views';

export const projectRoutes = new Hono<AppEnv>();

projectRoutes.get('/', (c) => c.redirect('/projects', 303));

projectRoutes.get('/projects', async (c) =>
  render(c, <ProjectsPage projects={await listProjects(c.env.DB, dateIn(c.env.TIME_ZONE))} />),
);

projectRoutes.get('/projects/new', (c) => render(c, <NewProjectPage fields={EMPTY} />));

projectRoutes.post('/projects', async (c) => {
  const { fields, parsed } = await readProject(c);
  if (!parsed.ok) {
    return render(c, <NewProjectPage fields={fields} errors={parsed.errors} />, 422);
  }
  const { documentId } = await createProject(c.env.DB, parsed.value);
  return c.redirect(`/documents/${documentId}`, 303);
});
