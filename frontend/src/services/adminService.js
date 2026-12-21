import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';

export const adminService = {
  async getCountries(params = {}) {
    if (!USE_MOCK_API) return apiClient.get('/admin/places/countries', { params });
    return mockDelay([{ id: 'IN', name: 'India' }]);
  },

  async getStates(params = {}) {
    if (!USE_MOCK_API) return apiClient.get('/admin/places/states', { params });
    return mockDelay([
      { id: 'AP', countryId: 'IN', name: 'Andhra Pradesh' },
      { id: 'TS', countryId: 'IN', name: 'Telangana' },
    ]);
  },
};
