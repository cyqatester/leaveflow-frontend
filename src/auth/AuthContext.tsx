import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import type { LoginResponse, User } from '../types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function loadStoredUser(): User | null {
  try {
    if (!localStorage.getItem('leaveflow.accessToken')) return null;
    const stored = localStorage.getItem('leaveflow.user');
    return stored ? (JSON.parse(stored) as User) : null;
  } catch {
    localStorage.removeItem('leaveflow.user');
    localStorage.removeItem('leaveflow.accessToken');
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadStoredUser);

  async function login(email: string, password: string): Promise<User> {
    const response = await api.post<LoginResponse>('/auth/login', { email, password }, { timeout: 150000 });
    localStorage.setItem('leaveflow.accessToken', response.data.accessToken);
    localStorage.setItem('leaveflow.user', JSON.stringify(response.data.user));
    setUser(response.data.user);
    return response.data.user;
  }

  function logout() {
    localStorage.removeItem('leaveflow.accessToken');
    localStorage.removeItem('leaveflow.user');
    setUser(null);
  }

  const value = useMemo(() => ({ user, isAuthenticated: Boolean(user), login, logout }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
