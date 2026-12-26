import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import adminApi from '../api/adminClient';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .get('/auth/me')
      .then(({ data }) => setAdmin(data.admin))
      .catch(() => setAdmin(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (credentials) => {
    const { data } = await adminApi.post('/auth/login', credentials);
    setAdmin(data.admin);
    return data;
  };

  const logout = async () => {
    try {
      await adminApi.post('/auth/logout');
    } finally {
      setAdmin(null);
    }
  };

  const value = useMemo(() => ({ admin, loading, login, logout }), [admin, loading]);
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  return useContext(AdminAuthContext);
}
