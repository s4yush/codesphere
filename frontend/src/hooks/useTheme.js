import { paintBars } from '#native';
import { useSyncExternalStore } from 'react';

const listeners = new Set();
const root = document.documentElement;

export const currentTheme = () => (root.dataset.theme === 'light' ? 'light' : 'dark');

paintBars(currentTheme());

export function toggleTheme() {
  const next = currentTheme() === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  paintBars(next);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'light' ? '#f4f5f9' : '#090b11');
  try {
    localStorage.setItem('cs_theme', next);
  } catch {
    // Storage can be full or blocked. The theme still changes for this visit.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useTheme = () => useSyncExternalStore(subscribeTheme, currentTheme);
