import { APP } from '#native';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/client';
import { getConsent } from '../utils/consent';

const normalize = (pathname) =>
  pathname
    .replace(/\/$/, '')
    .replace(/^\/problems\/.+/, '/problems/:slug')
    .replace(/^\/(discuss|mock)\/\d+$/, '/$1/:id') || '/';

export default function Tracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!APP && getConsent() === 'all') api.pageview(normalize(pathname));
  }, [pathname]);
  return null;
}
