import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '../types/user.types';
import * as authApi from '../api/auth.api';
import {
  SESSION_INVALIDATED_EVENT,
  SESSION_NOTICE_STORAGE_KEY,
} from '../api/axiosClient';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (userData: User) => void;
  updateUser: (userData: User) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SESSION_CHECK_INTERVAL_MS = 15_000;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const isInvalidatingRef = useRef(false);

  const forceLocalSignOut = useCallback((reason?: string) => {
    if (isInvalidatingRef.current) return;
    isInvalidatingRef.current = true;
    if (reason) {
      try {
        window.sessionStorage.setItem(SESSION_NOTICE_STORAGE_KEY, reason);
      } catch {
        // Ignore storage errors
      }
    }
    setUser(null);
    setIsAuthenticated(false);
    void authApi.logout().catch(() => {
      // Ignore logout network error when session is already invalidated
    }).finally(() => {
      isInvalidatingRef.current = false;
    });
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const currentUser = await authApi.verify();
        if (currentUser && currentUser.active !== false) {
          setUser(currentUser);
          setIsAuthenticated(true);
        } else {
          setUser(null);
          setIsAuthenticated(false);
        }
      } catch {
        setUser(null);
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };
    void checkAuth();
  }, []);

  useEffect(() => {
    const handleSessionInvalidated = (event: Event) => {
      if (!isAuthenticated) return;
      const customEvent = event as CustomEvent<string>;
      forceLocalSignOut(
        customEvent.detail ||
          'Tu sesión finalizó o tu cuenta fue deshabilitada. Iniciá sesión nuevamente.',
      );
    };

    window.addEventListener(SESSION_INVALIDATED_EVENT, handleSessionInvalidated);
    return () => {
      window.removeEventListener(
        SESSION_INVALIDATED_EVENT,
        handleSessionInvalidated,
      );
    };
  }, [forceLocalSignOut, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const verifyActiveSession = async () => {
      try {
        const currentUser = await authApi.verify();
        if (!currentUser || currentUser.active === false) {
          forceLocalSignOut(
            'Cuenta inactiva o bloqueada. Contacte al Administrador.',
          );
          return;
        }
        setUser(currentUser);
      } catch {
        // Interceptor dispatches SESSION_INVALIDATED_EVENT on 401/403
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void verifyActiveSession();
      }
    }, SESSION_CHECK_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void verifyActiveSession();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [forceLocalSignOut, isAuthenticated]);

  const login = (userData: User) => {
    try {
      window.sessionStorage.removeItem(SESSION_NOTICE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setUser(userData);
    setIsAuthenticated(true);
  };

  const updateUser = (userData: User) => {
    setUser(userData);
  };

  const logout = async () => {
    setUser(null);
    setIsAuthenticated(false);
    await authApi.logout();
  };

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated, isLoading, login, updateUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
};
