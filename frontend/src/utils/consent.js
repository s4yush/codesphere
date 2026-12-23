const KEY = 'cs_consent';
const listeners = new Set();

export const getConsent = () => localStorage.getItem(KEY);

export function setConsent(value) {
  if (value) localStorage.setItem(KEY, value);
  else localStorage.removeItem(KEY);
  listeners.forEach((listener) => listener());
}

export function subscribeConsent(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
