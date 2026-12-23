import { useEffect, useRef, useState } from 'react';
import { currentTheme } from '../hooks/useTheme';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading = null;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('blocked'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

// Cloudflare Turnstile. onToken gets a token that works once, or an empty text when it runs out.
export default function HumanCheck({ siteKey, onToken }) {
  const box = useRef(null);
  const report = useRef(onToken);
  report.current = onToken;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let widget;
    loadTurnstile()
      .then(() => {
        if (!active) return;
        widget = window.turnstile.render(box.current, {
          sitekey: siteKey,
          theme: currentTheme(),
          size: 'flexible',
          callback: (token) => {
            setFailed(false);
            report.current(token);
          },
          'expired-callback': () => report.current(''),
          'error-callback': () => {
            setFailed(true);
            report.current('');
          }
        });
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (widget !== undefined) window.turnstile.remove(widget);
    };
  }, [siteKey]);

  return (
    <div>
      <div ref={box} />
      {failed && (
        <p className="err" role="alert">
          The human check could not load. Turn off content blockers for this page and reload it.
        </p>
      )}
    </div>
  );
}
