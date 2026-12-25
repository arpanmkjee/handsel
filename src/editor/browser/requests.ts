/** Sends JSON to the server. The answer is null when there is no connection. */
export async function post(path: string, body: unknown = {}): Promise<Response | null> {
  try {
    return await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return null;
  }
}
