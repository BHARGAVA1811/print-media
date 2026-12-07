import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';

const COLLECTION = 'holidayCalendar';

export const HOLIDAY_TYPES = [
  'Public Holiday',
  'Company Holiday',
  'Optional Holiday',
  'Branch-specific Holiday',
];

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export const holidayCalendarService = {
  async getHolidayCalendar({
    companyId = '',
    branchId = 'ALL',
    year = '',
    holidayType = 'all',
    includeInactive = false,
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/holidays', {
        params: { companyId, branchId, year, holidayType },
      });
    }

    const db = mockDataService.getDatabase();
    const rows = (db[COLLECTION] || [])
      .filter((h) => !companyId || h.companyId === companyId)
      .filter((h) => includeInactive || h.status !== 'Inactive')
      .filter((h) => !year || String(h.date || '').startsWith(String(year)))
      .filter((h) => !holidayType || holidayType === 'all' || h.holidayType === holidayType)
      .filter((h) => {
        if (!branchId || branchId === 'ALL') return true;
        const branches = h.applicableBranches || ['ALL'];
        return branches.includes('ALL') || branches.includes(branchId);
      })
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

    return mockDelay(rows, 40);
  },

  async createHoliday(payload = {}) {
    if (!USE_MOCK_API) {
      return apiClient.post('/payroll/holidays', payload);
    }
    if (!payload.companyId) throw new Error('Company is required.');
    if (!String(payload.name || '').trim()) throw new Error('Holiday Name is required.');
    if (!payload.date) throw new Error('Holiday Date is required.');

    const db = mockDataService.getDatabase();
    const duplicate = (db[COLLECTION] || []).find(
      (h) =>
        h.companyId === payload.companyId &&
        h.date === payload.date &&
        String(h.name || '').trim().toLowerCase() === String(payload.name).trim().toLowerCase() &&
        h.status !== 'Inactive'
    );
    if (duplicate) {
      throw new Error(`Holiday "${payload.name}" already exists on ${payload.date}.`);
    }

    const record = {
      id: `HOL-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      companyId: payload.companyId,
      name: String(payload.name).trim(),
      date: payload.date,
      holidayType: HOLIDAY_TYPES.includes(payload.holidayType)
        ? payload.holidayType
        : 'Public Holiday',
      applicableBranches:
        Array.isArray(payload.applicableBranches) && payload.applicableBranches.length > 0
          ? payload.applicableBranches
          : ['ALL'],
      description: String(payload.description || '').trim(),
      status: payload.status || 'Active',
      createdBy: getActor(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(COLLECTION, [...(db[COLLECTION] || []), record]);
    return mockDelay(record, 50);
  },

  async updateHoliday(id, payload = {}) {
    if (!USE_MOCK_API) {
      return apiClient.put(`/payroll/holidays/${id}`, payload);
    }
    const db = mockDataService.getDatabase();
    const existing = db[COLLECTION] || [];
    const target = existing.find((h) => h.id === id);
    if (!target) throw new Error('Holiday record not found.');
    if (!String(payload.name ?? target.name).trim()) throw new Error('Holiday Name is required.');
    if (!(payload.date || target.date)) throw new Error('Holiday Date is required.');

    const updated = {
      ...target,
      ...payload,
      updatedBy: getActor(),
      updatedAt: new Date().toISOString(),
    };
    mockDataService.saveCollection(
      COLLECTION,
      existing.map((h) => (h.id === id ? updated : h))
    );
    return mockDelay(updated, 50);
  },
};
