import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../api/apiClient.js';
import { loginAccount, registerAccount } from '../api/authApi.js';
import { fetchMyMenus } from '../api/rbacApi.js';
import {
  findAuthorizedMenuByPath,
  flattenRbacMenuTree,
} from '../utils/menuTree.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [roles, setRoles] = useState([]);
  const [menus, setMenus] = useState([]);
  const [permissionsByMenuKey, setPermissionsByMenuKey] = useState({});
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [rbacRefreshing, setRbacRefreshing] = useState(false);
  const [authError, setAuthError] = useState(null);

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const pendingForceRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearSessionState = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setRoles([]);
    setMenus([]);
    setPermissionsByMenuKey({});
    setLoading(false);
    setRbacRefreshing(false);
  }, []);

  const refreshAuthorization = useCallback(
    async ({ silent = false, force = false } = {}) => {
      const token = getStoredToken();
      if (!token) {
        clearSessionState();
        return null;
      }
      if (inFlightRef.current) {
        if (force) {
          pendingForceRef.current = true;
        }
        if (silent) {
          return null;
        }
      }

      inFlightRef.current = true;
      if (!silent) {
        setLoading(true);
      } else {
        setRbacRefreshing(true);
      }
      setAuthError(null);

      try {
        const payload = await fetchMyMenus();
        if (!mountedRef.current) return null;

        setUser(payload.user || null);
        setRoles(Array.isArray(payload.roles) ? payload.roles : []);
        setMenus(Array.isArray(payload.menus) ? payload.menus : []);
        setPermissionsByMenuKey(payload.permissionsByMenuKey || {});
        return payload;
      } catch (err) {
        if (!mountedRef.current) return null;
        if (err.status === 401 || err.code === 'USER_INACTIVE') {
          clearSessionState();
        }
        setAuthError(err.message);
        return null;
      } finally {
        inFlightRef.current = false;
        if (pendingForceRef.current && mountedRef.current && getStoredToken()) {
          pendingForceRef.current = false;
          refreshAuthorization({ silent: true, force: false });
        } else if (mountedRef.current) {
          setLoading(false);
          setRbacRefreshing(false);
        }
      }
    },
    [clearSessionState]
  );

  useEffect(() => {
    if (getStoredToken()) {
      refreshAuthorization({ silent: false });
    }
  }, [refreshAuthorization]);

  useEffect(() => {
    function handleAuthInvalid() {
      clearSessionState();
    }
    function handleFocus() {
      if (getStoredToken()) {
        refreshAuthorization({ silent: true });
      }
    }
    function handleVisibility() {
      if (document.visibilityState === 'visible' && getStoredToken()) {
        refreshAuthorization({ silent: true });
      }
    }

    window.addEventListener('shiwansh:auth-invalid', handleAuthInvalid);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('shiwansh:auth-invalid', handleAuthInvalid);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [clearSessionState, refreshAuthorization]);

  const login = useCallback(
    async ({ email, password, portal }) => {
      const loginPayload = await loginAccount({
        email,
        password,
        ...(portal ? { portal } : {}),
      });
      setStoredToken(loginPayload.token, loginPayload.user?.role || null);
      const accessPayload = await refreshAuthorization({ silent: false });
      return accessPayload?.user || loginPayload.user;
    },
    [refreshAuthorization]
  );

  const registerEmployee = useCallback(
    async ({ name, email, password }) => {
      const regPayload = await registerAccount({ name, email, password });
      setStoredToken(regPayload.token, 'user');
      const accessPayload = await refreshAuthorization({ silent: false });
      return accessPayload?.user || regPayload.user;
    },
    [refreshAuthorization]
  );

  const logout = useCallback(() => {
    setAuthError(null);
    clearSessionState();
  }, [clearSessionState]);

  const flatMenus = useMemo(() => flattenRbacMenuTree(menus), [menus]);

  const can = useCallback(
    (menuKey, permissionCode = 'view') => {
      if (!menuKey || !permissionCode) return false;
      const perms = permissionsByMenuKey[String(menuKey).trim()];
      return Array.isArray(perms) && perms.includes(String(permissionCode).trim());
    },
    [permissionsByMenuKey]
  );

  const canAny = useCallback(
    (checks = []) =>
      Array.isArray(checks) &&
      checks.some(({ menuKey, permissionCode = 'view' }) =>
        can(menuKey, permissionCode)
      ),
    [can]
  );

  const getMenuPermissions = useCallback(
    (menuKey) => {
      const perms = permissionsByMenuKey[String(menuKey || '').trim()];
      return Array.isArray(perms) ? perms : [];
    },
    [permissionsByMenuKey]
  );

  const findMenuByRoute = useCallback(
    (pathname) => findAuthorizedMenuByPath(menus, pathname),
    [menus]
  );

  const hasRole = useCallback(
    (roleId) => roles.some((r) => r.roleId === roleId),
    [roles]
  );

  const value = useMemo(
    () => ({
      user,
      roles,
      menus,
      flatMenus,
      permissionsByMenuKey,
      loading,
      rbacRefreshing,
      authError,
      isAuthenticated: Boolean(user),
      isSuperAdmin: hasRole('role-super-admin'),
      isAdmin: hasRole('role-admin'),
      login,
      registerEmployee,
      logout,
      refreshAuthorization,
      can,
      canAny,
      getMenuPermissions,
      findMenuByRoute,
      hasRole,
    }),
    [
      user,
      roles,
      menus,
      flatMenus,
      permissionsByMenuKey,
      loading,
      rbacRefreshing,
      authError,
      hasRole,
      login,
      registerEmployee,
      logout,
      refreshAuthorization,
      can,
      canAny,
      getMenuPermissions,
      findMenuByRoute,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function usePermission(menuKey, permissionCode = 'view') {
  const { can } = useAuth();
  return can(menuKey, permissionCode);
}
