/**
 * Runs something once when the browser has time, so that letters come first.
 * More calls before that moment change nothing.
 */
export function whenIdle(run: () => void, longest = 500) {
  let isPlanned = false;
  const start = () => {
    isPlanned = false;
    run();
  };
  return () => {
    if (isPlanned) return;
    isPlanned = true;
    // Older versions of Safari do not have it.
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: longest });
    else setTimeout(start, 100);
  };
}
