import { deleteOldSources } from './ai/sources';
import { app } from './app';
import { deleteOldAttempts } from './auth/attempts';
import { deleteExpiredSessions } from './auth/sessions';
import type { Bindings } from './env';

export default {
  fetch: app.fetch,
  /** Runs every hour. One job that fails does not stop the others. */
  async scheduled(_controller, env) {
    const results = await Promise.allSettled([
      deleteExpiredSessions(env.DB),
      deleteOldAttempts(env.DB),
      deleteOldSources(env.DB),
    ]);
    for (const result of results) {
      if (result.status === 'rejected') console.error('A scheduled job failed.', result.reason);
    }
  },
} satisfies ExportedHandler<Bindings>;
