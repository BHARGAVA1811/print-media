import { storage } from '../utils/storage';
import { DEFAULT_FAVORITES } from '../mock/dashboardData';
import { MOCK_NOTIFICATIONS } from '../mock/notificationsData';

const SIDEBAR_COLLAPSED_KEY = 'sidebar_collapsed';
const FAVORITES_KEY = 'favorites';
const NOTIFICATIONS_KEY = 'notifications';

export const appService = {
  getSidebarCollapsed() {
    return Boolean(storage.get(SIDEBAR_COLLAPSED_KEY, false));
  },

  saveSidebarCollapsed(collapsed) {
    storage.set(SIDEBAR_COLLAPSED_KEY, Boolean(collapsed));
  },

  getFavorites() {
    return storage.get(FAVORITES_KEY, DEFAULT_FAVORITES);
  },

  saveFavorites(favorites) {
    storage.set(FAVORITES_KEY, favorites);
  },

  getNotifications() {
    return storage.get(NOTIFICATIONS_KEY, MOCK_NOTIFICATIONS);
  },

  saveNotifications(notifications) {
    storage.set(NOTIFICATIONS_KEY, notifications);
  },
};
