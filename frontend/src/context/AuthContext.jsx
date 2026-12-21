import { useEffect, useState } from 'react';
import { AuthContext } from './contextObjects';
import { authService } from '../services/authService';
import { companyService } from '../services/companyService';
import { storageService } from '../storage/storageService';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    storageService.initAndVerifySchema();
    return authService.getStoredSession();
  });
  const [rememberedUsername, setRememberedUsername] = useState(() =>
    authService.getRememberedUsername()
  );

  useEffect(() => {
    const onExpired = () => {
      companyService.clearContext();
      setUser(null);
    };
    window.addEventListener('auth-session-expired', onExpired);
    return () => window.removeEventListener('auth-session-expired', onExpired);
  }, []);

  const login = async ({ username, password, rememberUsername }) => {
    const response = await authService.login({ username, password, rememberUsername });
    setUser(response.user);
    setRememberedUsername(authService.getRememberedUsername());
    return response;
  };

  const logout = async () => {
    await authService.logout();
    companyService.clearContext();
    setUser(null);
  };

  const updateUserProfile = (patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...patch };
      authService.saveSession(updated);
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        rememberedUsername,
        isAuthenticated: Boolean(user),
        login,
        logout,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
