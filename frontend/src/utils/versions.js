import { read, write } from './storage';

const KEEP = 15;
const key = (slug) => `cs_versions:${slug}`;

export const loadVersions = (slug) => read(key(slug), []);

// Keeps the code of the last runs and submissions on this device, newest first.
export function saveVersion(slug, version) {
  const list = loadVersions(slug);
  const same = list[0]?.code === version.code && list[0]?.language === version.language;
  write(key(slug), [{ ...version, at: Date.now() }, ...(same ? list.slice(1) : list)].slice(0, KEEP));
}
