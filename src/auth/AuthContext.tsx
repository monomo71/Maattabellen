import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { clearStoredAuth, getStoredAuth, setStoredAuth, type StoredAuth } from '../services/apiClient';
import { login as loginRequest } from '../services/apiCatalogService';

type AuthContextValue = {
  auth: StoredAuth | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => getStoredAuth());

  const value = useMemo<AuthContextValue>(
    () => ({
      auth,
      async login(email, password) {
        const nextAuth = await loginRequest({ email, password });
        setStoredAuth(nextAuth);
        setAuth(nextAuth);
      },
      logout() {
        clearStoredAuth();
        setAuth(null);
      },
    }),
    [auth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }

  return context;
}
