import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getMe, login as apiLogin, register as apiRegister } from './api/auth.js';
import { setAuthToken, setUnauthorizedHandler } from './api/request.js';

const SESSION_STORAGE_KEY = 'reading_list_session';
const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.token === 'string' && parsed.user && typeof parsed.user === 'object') {
      return { token: parsed.token, user: parsed.user };
    }
    return null;
  } catch (_err) {
    return null;
  }
}

function initializeSession() {
  const stored = readStoredSession();
  setAuthToken(stored?.token || null);
  return stored;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(initializeSession);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setAuthToken(null);
    setSession(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    if (!session?.token) return;
    let active = true;
    const activeToken = session.token;

    getMe()
      .then((freshUser) => {
        if (!active || !freshUser) return;
        setSession((prev) => {
          if (!prev || prev.token !== activeToken) return prev;
          const nextSession = { token: prev.token, user: freshUser };
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
          return nextSession;
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [session?.token]);

  const login = useCallback(async (email, password) => {
    const data = await apiLogin(email, password);
    const nextSession = { token: data.token, user: data.user };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
    setAuthToken(nextSession.token);
    setSession(nextSession);
    return data.user;
  }, []);

  const register = useCallback(async (email, password) => {
    return apiRegister(email, password);
  }, []);

  const value = {
    user: session?.user || null,
    token: session?.token || null,
    isAuthenticated: Boolean(session?.token && session?.user),
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
