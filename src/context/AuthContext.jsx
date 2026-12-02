import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  signup as signupRequest,
  login as loginRequest,
  loginWithGoogle as loginWithGoogleRequest,
  logout as logoutRequest,
  fetchCurrentUser,
  resetPassword as resetPasswordRequest,
} from '../utils/authApi';
import { setToken, clearToken, getToken } from '../utils/authToken';
import { API_BASE_URL } from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // In production the session travels only as a saved token (see api.js),
    // so with no token there's nobody signed in: skip the round trip.
    if (API_BASE_URL && !getToken()) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    fetchCurrentUser()
      .then(({ user }) => setUser(user))
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      signup: async (payload) => {
        const { user, token } = await signupRequest(payload);
        setToken(token);
        setUser(user);
        return user;
      },
      login: async (payload) => {
        const { user, token } = await loginRequest(payload);
        setToken(token);
        setUser(user);
        return user;
      },
      loginWithGoogle: async (credential) => {
        const { user, token } = await loginWithGoogleRequest(credential);
        setToken(token);
        setUser(user);
        return user;
      },
      // Sets the new password and signs the user straight in.
      resetPassword: async (payload) => {
        const { user, token } = await resetPasswordRequest(payload);
        setToken(token);
        setUser(user);
        return user;
      },
      logout: async () => {
        await logoutRequest();
        clearToken();
        setUser(null);
      },
    }),
    [user, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
