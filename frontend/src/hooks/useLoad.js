import { useCallback, useEffect, useState } from 'react';

// Loads data for a page. load(signal) returns a promise, deps say when to load again.
export function useLoad(load, deps) {
  const [state, setState] = useState({ data: null, error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, error: '' }));
    load(controller.signal)
      .then((data) => !controller.signal.aborted && setState({ data, error: '' }))
      .catch((e) => !controller.signal.aborted && setState((s) => ({ ...s, error: e.message })));
    return () => controller.abort();
    // The caller lists what the request depends on.
  }, [...deps, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback((change) => setState((s) => ({ ...s, data: typeof change === 'function' ? change(s.data) : change })), []);
  return { ...state, retry, setData };
}
