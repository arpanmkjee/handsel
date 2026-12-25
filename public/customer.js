// Saves the answers while the customer writes. Without this script, the button at
// the end of the page sends all answers together.

const PAUSE = 700;

for (const form of document.querySelectorAll('form[data-answers]')) {
  const status = form.querySelector('[role="status"]');
  const changed = new Set();
  let timer;
  let isSending = false;

  const show = (state) => {
    status.hidden = false;
    const text = status.dataset[state];
    if (status.textContent !== text) status.textContent = text;
  };

  const save = async () => {
    clearTimeout(timer);
    if (isSending || changed.size === 0) return;
    const names = [...changed];
    changed.clear();
    const all = new FormData(form);
    const body = new URLSearchParams({ version: all.get('version') });
    for (const name of names) {
      body.append('line', name.slice(2));
      for (const value of all.getAll(name)) body.append(name, value);
    }
    isSending = true;
    let isSaved = false;
    try {
      const response = await fetch(form.dataset.answers, { method: 'POST', body, keepalive: true });
      isSaved = response.ok;
    } catch {
      // No connection. The next change or the button sends these answers again.
    }
    isSending = false;
    if (!isSaved) for (const name of names) changed.add(name);
    show(isSaved ? 'saved' : 'failed');
    if (isSaved && changed.size > 0) save();
  };

  document.addEventListener('input', ({ target }) => {
    if (target.form !== form || !target.name.startsWith('a:')) return;
    changed.add(target.name);
    show('saving');
    clearTimeout(timer);
    timer = setTimeout(save, PAUSE);
  });
  form.addEventListener('submit', () => clearTimeout(timer));
  window.addEventListener('online', save);
  document.addEventListener('visibilitychange', save);
}
