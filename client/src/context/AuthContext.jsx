import { createContext, useCallback, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as authApi from '../services/auth.js';
import { readView, writeView } from '../services/api.js';
import { ROLE_HOME } from '../lib/roles.js';

const AuthContext = createContext(null);
const ME_KEY = ['auth', 'me'];

// While acting as a resident the server confirms it (actingAs) and the app presents the person as a student.
const present = (u) => (u?.actingAs === 'student' ? { ...u, role: 'student', realRole: u.role } : u);

const fetchMe = async () => {
  try {
    return present(await authApi.getMe());
  } catch (err) {
    if (err.status === 401) return null;
    // A leftover "resident view" from an earlier sign-in that no longer applies: drop it and load the main view.
    if (err.status === 403 && readView()) {
      writeView(null);
      return present(await authApi.getMe());
    }
    throw err;
  }
};

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: user = null, isLoading, refetch } = useQuery({
    queryKey: ME_KEY,
    queryFn: fetchMe,
    retry: false,
    staleTime: Infinity,
  });

  const login = useCallback(
    async (credentials) => {
      writeView(null); // a fresh sign-in always starts in the person's main view
      const next = await authApi.login(credentials);
      queryClient.setQueryData(ME_KEY, next);
      return next;
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload) => {
      const next = await authApi.register(payload);
      queryClient.setQueryData(ME_KEY, next);
      return next;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      writeView(null);
      // Leave for the landing page before the session clears, so route guards don't bounce to /login.
      navigate('/', { replace: true });
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, null);
    }
  }, [queryClient, navigate]);

  // For sign-in methods that finish elsewhere (Google, emailed code, password change).
  const setUser = useCallback((next) => queryClient.setQueryData(ME_KEY, next), [queryClient]);

  const refresh = useCallback(async () => (await refetch()).data ?? null, [refetch]);

  // Owner (or warden...) who also lives at another property: flip between the two views of the same login.
  const switchView = useCallback(
    async (view) => {
      writeView(view);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      const next = (await refetch()).data;
      navigate(next ? ROLE_HOME[next.role] : '/', { replace: true });
    },
    [queryClient, refetch, navigate],
  );

  const value = useMemo(
    () => ({ user, loading: isLoading, login, register, logout, refresh, setUser, switchView }),
    [user, isLoading, login, register, logout, refresh, setUser, switchView],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
