'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { clearStoredTokens, getStoredTokens, setStoredTokens } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { AuthSession, AuthUser, ModuleName, ModulePermissionsMap, Role } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  permissions: ModulePermissionsMap;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  demoLogin: (role: Role, password?: string) => Promise<void>;
  logout: () => Promise<void>;
  hasModuleAccess: (module: ModuleName, action?: 'view' | 'edit') => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<ModulePermissionsMap>({});
  const [isLoading, setIsLoading] = useState(true);

  const applySession = useCallback((session: AuthSession) => {
    setStoredTokens(session.accessToken, session.refreshToken);
    setUser(session.user);
    setPermissions(session.permissions ?? {});
  }, []);

  useEffect(() => {
    const init = async () => {
      const { accessToken } = getStoredTokens();
      if (!accessToken) {
        setIsLoading(false);
        return;
      }

      try {
        const me = await authApi.me();
        setUser(me.user);
        setPermissions(me.permissions ?? {});
      } catch {
        clearStoredTokens();
        setUser(null);
        setPermissions({});
      } finally {
        setIsLoading(false);
      }
    };

    void init();
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login({ email, password });
      applySession(session);
    },
    [applySession],
  );

  const demoLogin = useCallback(
    async (role: Role, password?: string) => {
      const session = await authApi.demoLogin({ role, password });
      applySession(session);
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore logout network error when clearing local session
    } finally {
      clearStoredTokens();
      setUser(null);
      setPermissions({});
      queryClient.clear();
    }
  }, [queryClient]);

  const hasModuleAccess = useCallback(
    (module: ModuleName, action: 'view' | 'edit' = 'view') => {
      if (!user) return false;
      if (user.role === Role.ADMIN) return true;
      const access = permissions[module];
      if (!access) return false;
      return action === 'edit' ? Boolean(access.edit) : Boolean(access.view || access.edit);
    },
    [user, permissions],
  );

  return (
    <AuthContext.Provider
      value={{ user, permissions, isLoading, login, demoLogin, logout, hasModuleAccess }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
