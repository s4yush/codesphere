import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { forget } from '#native';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((data) => active && setUser(data))
      .catch(() => null)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const clear = () => setUser(null);
    window.addEventListener('cs:unauthorized', clear);
    return () => window.removeEventListener('cs:unauthorized', clear);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      forget();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      logout,
      update: setUser,
      refresh: async () => setUser(await api.me()),
      login: async (credentials) => {
        const data = await api.login(credentials);
        setUser(data);
        return data;
      },
      register: async (details) => {
        const data = await api.register(details);
        setUser(data);
        return data;
      }
    }),
    [user, loading, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
