import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../api/apiClient.js';
import {
  fetchCurrentUser,
  loginAccount,
  registerAccount,
} from '../api/authApi.js';
import AuthModal from '../components/AuthModal.jsx';

const AuthContext = createContext(null);

function hasAdminRole(account) {
  return account?.role === 'admin' || account?.role === 'superadmin';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(
    Boolean(getStoredToken('user'))
  );

  const [adminUser, setAdminUser] = useState(null);
  const [adminLoading, setAdminLoading] = useState(
    Boolean(getStoredToken('admin'))
  );

  const [modalMode, setModalMode] = useState(null);
  const [authNotice, setAuthNotice] = useState(null);

  useEffect(() => {
    let active = true;

    if (getStoredToken('user')) {
      fetchCurrentUser('user')
        .then((res) => {
          if (active && res?.user) {
            setUser(res.user);
          }
        })
        .catch(() => {
          clearStoredToken('user');
          if (active) setUser(null);
        })
        .finally(() => {
          if (active) setAuthLoading(false);
        });
    } else {
      setAuthLoading(false);
    }

    if (getStoredToken('admin')) {
      fetchCurrentUser('admin')
        .then((res) => {
          if (active && hasAdminRole(res?.user)) {
            setAdminUser(res.user);
          } else {
            clearStoredToken('admin');
          }
        })
        .catch(() => {
          clearStoredToken('admin');
          if (active) setAdminUser(null);
        })
        .finally(() => {
          if (active) setAdminLoading(false);
        });
    } else {
      setAdminLoading(false);
    }

    return () => {
      active = false;
    };
  }, []);

  const openLogin = useCallback((notice = null) => {
    setAuthNotice(typeof notice === 'string' ? notice : null);
    setModalMode('login');
  }, []);

  const openRegister = useCallback((notice = null) => {
    setAuthNotice(typeof notice === 'string' ? notice : null);
    setModalMode('register');
  }, []);

  const closeModal = useCallback(() => {
    setModalMode(null);
    setAuthNotice(null);
  }, []);

  const login = useCallback(async (credentials) => {
    const payload = await loginAccount(credentials);
    setStoredToken(payload.token, 'user');
    setUser(payload.user);
    setModalMode(null);
    setAuthNotice(null);
    return payload.user;
  }, []);

  const register = useCallback(async (details) => {
    const payload = await registerAccount(details);
    setStoredToken(payload.token, 'user');
    setUser(payload.user);
    setModalMode(null);
    setAuthNotice(null);
    return payload.user;
  }, []);

  const logout = useCallback(() => {
    clearStoredToken('user');
    setUser(null);
  }, []);

  const loginAdmin = useCallback(async (credentials) => {
    const payload = await loginAccount(credentials);
    if (!hasAdminRole(payload.user)) {
      throw new Error(
        'Only Admin or Super Admin credentials can sign in to the Admin Portal.'
      );
    }
    setStoredToken(payload.token, 'admin');
    setAdminUser(payload.user);
    return payload.user;
  }, []);

  const logoutAdmin = useCallback(() => {
    clearStoredToken('admin');
    setAdminUser(null);
  }, []);

  const isAdmin = hasAdminRole(adminUser);
  const isSuperAdmin = adminUser?.role === 'superadmin';

  const value = useMemo(
    () => ({
      user,
      authLoading,
      adminUser,
      adminLoading,
      isAdmin,
      isSuperAdmin,
      modalMode,
      authNotice,
      openLogin,
      openRegister,
      closeModal,
      login,
      register,
      logout,
      loginAdmin,
      logoutAdmin,
    }),
    [
      user,
      authLoading,
      adminUser,
      adminLoading,
      isAdmin,
      isSuperAdmin,
      modalMode,
      authNotice,
      openLogin,
      openRegister,
      closeModal,
      login,
      register,
      logout,
      loginAdmin,
      logoutAdmin,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthModal />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
