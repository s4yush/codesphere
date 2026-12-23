import { useEffect, useState } from 'react';
import { api } from '../api/client';

const NONE = { google: false, email: false, turnstile: '' };
let cached = null;

// What this site has set up: Google sign-in, emails and the Cloudflare check. Null while loading.
export function useAuthOptions() {
  const [options, setOptions] = useState(cached);
  useEffect(() => {
    if (cached) return undefined;
    let active = true;
    api
      .authOptions()
      .then((data) => {
        cached = data;
        return data;
      })
      .catch(() => NONE)
      .then((data) => active && setOptions(data));
    return () => {
      active = false;
    };
  }, []);
  return options;
}
