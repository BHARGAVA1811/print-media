import { useEffect, useState } from 'react';
import { AppContext } from './contextObjects';
import { appService } from '../services/appService';
import { favoritesService } from '../services/favoritesService';
import { useAuth } from '../hooks/useAuth';

export function AppProvider({ children }) {
  const { user } = useAuth();
  const username = user?.username || 'admin';

  const [sidebarCollapsed, setSidebarCollapsedState] = useState(() =>
    appService.getSidebarCollapsed()
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [favorites, setFavorites] = useState(() =>
    favoritesService.getStoredFavorites(username)
  );
  const [notifications, setNotifications] = useState(() => appService.getNotifications());

  // Keep favorites scoped to the active mock user without calling setState synchronously inside effect
  useEffect(() => {
    let mounted = true;
    favoritesService.getFavorites(username).then((list) => {
      if (mounted) setFavorites(list);
    });
    return () => {
      mounted = false;
    };
  }, [username]);

  const setSidebarCollapsed = (next) => {
    const resolved = typeof next === 'function' ? next(sidebarCollapsed) : Boolean(next);
    appService.saveSidebarCollapsed(resolved);
    setSidebarCollapsedState(resolved);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  const isFavorite = (path) => favorites.some((fav) => fav.path === path);

  const addFavorite = async (item) => {
    const next = await favoritesService.addFavorite(username, item);
    setFavorites(next);
    return next;
  };

  const removeFavorite = async (path) => {
    const next = await favoritesService.removeFavorite(username, path);
    setFavorites(next);
    return next;
  };

  const reorderFavorites = async (nextList) => {
    const next = await favoritesService.reorderFavorites(username, nextList);
    setFavorites(next);
    return next;
  };

  const toggleFavorite = async (item) => {
    if (isFavorite(item.path)) {
      await removeFavorite(item.path);
      return false;
    }
    await addFavorite(item);
    return true;
  };

  const markNotificationRead = (id) => {
    const updated = notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    appService.saveNotifications(updated);
    setNotifications(updated);
  };

  const markAllNotificationsRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    appService.saveNotifications(updated);
    setNotifications(updated);
  };

  return (
    <AppContext.Provider
      value={{
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
        mobileDrawerOpen,
        setMobileDrawerOpen,
        favorites,
        isFavorite,
        addFavorite,
        toggleFavorite,
        removeFavorite,
        reorderFavorites,
        notifications,
        unreadCount: notifications.filter((n) => !n.read).length,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
