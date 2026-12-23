import { useEffect } from 'react';

const SITE = 'CodeSphere';

function setTag(selector, attrs) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    document.head.appendChild(tag);
  }
  Object.entries(attrs).forEach(([key, value]) => tag.setAttribute(key, value));
}

export function useMeta(title, description, { noindex = false } = {}) {
  useEffect(() => {
    if (title) document.title = title === SITE ? title : `${title} | ${SITE}`;
    if (description) {
      setTag('meta[name="description"]', { name: 'description', content: description });
      setTag('meta[property="og:description"]', { property: 'og:description', content: description });
    }
    if (title) setTag('meta[property="og:title"]', { property: 'og:title', content: document.title });
    if (noindex) setTag('meta[name="robots"]', { name: 'robots', content: 'noindex, nofollow' });
    else document.head.querySelector('meta[name="robots"]')?.remove();
  }, [title, description, noindex]);
}
