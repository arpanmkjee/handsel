// Small helpers for pages that also work without scripts.

for (const button of document.querySelectorAll('[data-print]')) {
  button.addEventListener('click', () => window.print());
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const source = document.getElementById(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(source.value);
    } catch {
      // Without permission for the clipboard, this older way still works.
      source.focus();
      source.select();
      document.execCommand('copy');
      button.focus();
    }
    button.textContent = button.dataset.done;
  });
}
