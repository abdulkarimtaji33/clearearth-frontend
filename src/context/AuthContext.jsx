import { createContext, useState, useEffect, useCallback } from 'react';
import React from 'react';
import apiService from '../services/api';
import { getUserRole, normalizePermissions, collectPermissionsFromUserPayload } from '../utils/authHelpers';
import { setBaseCurrency } from '../utils/currency';

export const AuthContext = createContext(undefined);

/** Last successful /auth/me answer, so a server error on reload does not look like being signed out. */
const SESSION_KEY = 'sessionUser';
const savedSession = () => {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  // Set when a signed-in browser cannot load its user because the server is failing.
  const [serverError, setServerError] = useState('');

  const applySession = useCallback((data) => {
    const userPayload = data.user || data;
    setUser(userPayload);
    setTenant(data.tenant ?? userPayload.tenant);
    setBaseCurrency((data.tenant ?? userPayload.tenant)?.baseCurrency);
    setPermissions(collectPermissionsFromUserPayload(data));
    setIsAuthenticated(true);
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const token = apiService.getAuthToken();
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await apiService.getCurrentUser();
      if (response.success && response.data) {
        const data = response.data;
        applySession(data);
        setServerError('');
        try { localStorage.setItem(SESSION_KEY, JSON.stringify(data)); } catch { /* storage full or blocked */ }
        // Cache tenant logo so Logo.js can read it without an extra API call
        const logo = response.data.tenant?.logo;
        if (logo) {
          try { sessionStorage.setItem('tenantLogo', apiService.getUploadUrl(logo)); } catch { /* ignore */ }
        }
      }
    } catch (error) {
      console.error('Failed to load user:', error);
      // Only wipe the session on auth failures — keep tokens on network/server blips
      if (error?.status === 401 || error?.status === 403) {
        apiService.clearTokens();
        setIsAuthenticated(false);
        setUser(null);
        setTenant(null);
        setPermissions([]);
      } else {
        // Server or network trouble is not a sign out: stay in, and let each page show its own error.
        const saved = savedSession();
        if (saved) applySession(saved);
        else setServerError(error?.message || 'Internal server error');
      }
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    try {
      const response = await apiService.login(credentials);
      if (response.success && response.data) {
        const data = response.data;
        const userData = data.user || data;
        setUser(userData);
        setTenant(data.tenant);
        setPermissions(collectPermissionsFromUserPayload(data));
        setIsAuthenticated(true);
        await loadUser();
        return response;
      }
      throw new Error(response.message || 'Login failed');
    } catch (error) {
      throw error;
    }
  };

  const register = async (data) => {
    try {
      const response = await apiService.register(data);
      if (response.success && response.data) {
        const data = response.data;
        const userData = data.user || data;
        setUser(userData);
        setTenant(data.tenant);
        setPermissions(collectPermissionsFromUserPayload(data));
        setIsAuthenticated(true);
        await loadUser();
        return response;
      }
      throw new Error(response.message || 'Registration failed');
    } catch (error) {
      throw error;
    }
  };

  const logout = async () => {
    try {
      await apiService.logout();
    } catch (error) {
      console.error('Logout error:', error);
      if (apiService.getAuthToken()) return; // the server refused it: still signed in
    }
    setUser(null);
    setTenant(null);
    setPermissions([]);
    setIsAuthenticated(false);
  };

  const effectivePermissions = useCallback(() => {
    const fromState = normalizePermissions(permissions);
    if (fromState.length) return fromState;
    return collectPermissionsFromUserPayload(user);
  }, [permissions, user]);

  // Permissions are the effective set from the API: role permissions ± per-user overrides.
  const hasPermission = (permission) => {
    if (!user) return false;
    if (getUserRole(user) === 'super_admin' || user.access?.isSuperAdmin) return true;
    return effectivePermissions().includes(permission);
  };

  const hasAnyPermission = (permissionList) => permissionList.some((p) => hasPermission(p));

  // Display-only helper; avoid using role names for access decisions — use permissions.
  const hasRole = (role) => {
    if (!user) return false;
    return getUserRole(user) === role;
  };

  /** "Admin-level" = holds the admin dashboard permission (or is Super Admin). */
  const hasAdminDashboardAccess = useCallback(() => {
    if (!user) return false;
    if (getUserRole(user) === 'super_admin' || user.access?.isSuperAdmin) return true;
    return effectivePermissions().includes('dashboard.view_admin');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, permissions]);

  /** Data scope for a module: 'own' | 'team' | 'all'. */
  const getScope = (moduleKey, fallback = 'all') => user?.access?.scopes?.[moduleKey] || fallback;

  /** True when a field group (e.g. "financials") is hidden for this user. */
  const hidesField = (group) => Boolean(user?.access?.hiddenFieldGroups?.includes(group)) && !user?.access?.isSuperAdmin;

  const value = {
    user,
    tenant,
    permissions,
    loading,
    isAuthenticated,
    serverError,
    login,
    register,
    logout,
    loadUser,
    hasPermission,
    hasAnyPermission,
    hasRole,
    hasAdminDashboardAccess,
    getScope,
    hidesField,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
