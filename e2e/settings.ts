/** Another number lets two parts of the tests run at the same time, each with its own server. */
export const PORT = Number(process.env.TEST_PORT ?? 8798);
export const AI_PORT = PORT + 1;
export const ORIGIN = `http://localhost:${PORT}`;
export const FREELANCER_STATE = `.wrangler/e2e-${PORT}/freelancer.json`;
