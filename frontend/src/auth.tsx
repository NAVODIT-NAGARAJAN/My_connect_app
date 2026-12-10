import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import type { User } from './types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (employeeId: string, password: string, organizationCode?: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem('myconnect.accessToken');
      setUser(null);
    };
    window.addEventListener('myconnect:unauthorized', handleUnauthorized);
    const token = localStorage.getItem('myconnect.accessToken');
    if (!token) {
      setLoading(false);
      return () => window.removeEventListener('myconnect:unauthorized', handleUnauthorized);
    }
    api.me().then(({ user: currentUser }) => setUser(currentUser)).catch(handleUnauthorized).finally(() => setLoading(false));
    return () => window.removeEventListener('myconnect:unauthorized', handleUnauthorized);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    signIn: async (employeeId, password, organizationCode) => {
      const response = await api.login(employeeId, password, organizationCode);
      localStorage.setItem('myconnect.accessToken', response.token);
      setUser(response.employee);
    },
    signOut: () => {
      localStorage.removeItem('myconnect.accessToken');
      setUser(null);
    },
  }), [loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
