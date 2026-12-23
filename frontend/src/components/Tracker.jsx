import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/client';
import { getConsent } from '../utils/consent';

const normalize = (pathname) => (pathname.startsWith('/problems/') ? '/problems/:slug' : pathname.replace(/\/$/, '') || '/');

export default function Tracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (getConsent() === 'all') api.pageview(normalize(pathname));
  }, [pathname]);
  return null;
}
