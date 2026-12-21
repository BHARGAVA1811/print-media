import apiClient, { mockDelay } from './apiClient';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { DEFAULT_FAVORITES } from '../mock/dashboardData';
import { storage } from '../utils/storage';

function getUserFavoritesKey(username = 'admin') {
  const safeUser = String(username || 'admin').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return `favorites_${safeUser}`;
}

function readStoredFavorites(username) {
  const key = getUserFavoritesKey(username);
  const existing = storage.get(key, null);
  if (Array.isArray(existing)) {
    return existing;
  }
  storage.set(key, DEFAULT_FAVORITES);
  return DEFAULT_FAVORITES;
}

export const favoritesService = {
  getStoredFavorites(username) {
    return readStoredFavorites(username);
  },

  async getFavorites(username) {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(readStoredFavorites(username), 100),
      httpHandler: () => apiClient.get(API_ENDPOINTS.users.favorites, { params: { username } }),
    });
  },

  async addFavorite(username, item) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const current = readStoredFavorites(username);
        if (current.some((f) => f.path === item.path)) {
          throw new Error('This screen is already in your favorites.');
        }
        const next = [...current, item];
        storage.set(getUserFavoritesKey(username), next);
        return mockDelay(next, 100);
      },
      httpHandler: () => apiClient.post(API_ENDPOINTS.users.favorites, { username, ...item }),
    });
  },

  async removeFavorite(username, path) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const current = readStoredFavorites(username);
        const next = current.filter((f) => f.path !== path);
        storage.set(getUserFavoritesKey(username), next);
        return mockDelay(next, 100);
      },
      httpHandler: () => apiClient.delete(API_ENDPOINTS.users.favorites, { data: { username, path } }),
    });
  },

  async reorderFavorites(username, nextList) {
    return dataProvider.dispatch({
      mockHandler: () => {
        storage.set(getUserFavoritesKey(username), nextList);
        return mockDelay(nextList, 80);
      },
      httpHandler: () =>
        apiClient.put(API_ENDPOINTS.users.favoriteOrder, { username, items: nextList }),
    });
  },
};
