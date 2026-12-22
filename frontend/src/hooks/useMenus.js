import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMenus } from '../api/menuApi.js';

/**
 * Loads menus from the backend and optionally re-syncs when the browser tab regains focus.
 */
export function useMenus({ activeOnly = false, refreshOnFocus = false } = {}) {
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const mountedRef = useRef(true);
  const hasLoadedRef = useRef(false);
  const inFlightRef = useRef(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadMenus = useCallback(
    async ({ silent = false, skipIfBusy = false } = {}) => {
      if (skipIfBusy && inFlightRef.current) {
        return;
      }

      const requestId = ++requestIdRef.current;
      inFlightRef.current = true;

      if (!silent || !hasLoadedRef.current) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);

      try {
        const items = await fetchMenus({ activeOnly });
        if (mountedRef.current && requestId === requestIdRef.current) {
          setMenus(items);
          hasLoadedRef.current = true;
        }
      } catch (err) {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setError(err.message);
        }
      } finally {
        if (requestId === requestIdRef.current) {
          inFlightRef.current = false;
          if (mountedRef.current) {
            setLoading(false);
            setRefreshing(false);
          }
        }
      }
    },
    [activeOnly]
  );

  const refreshMenus = useCallback(() => {
    return loadMenus({ silent: hasLoadedRef.current });
  }, [loadMenus]);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  useEffect(() => {
    if (!refreshOnFocus) return undefined;

    function handleFocus() {
      loadMenus({ silent: true, skipIfBusy: true });
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        loadMenus({ silent: true, skipIfBusy: true });
      }
    }

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refreshOnFocus, loadMenus]);

  return {
    menus,
    loading,
    refreshing,
    error,
    refreshMenus,
  };
}
