import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { masterService } from './masterService';
import { isValidIndianPin } from '../utils/validators';

export const locationService = {
  // ---------------- COUNTRIES ----------------
  async getCountries({ status = 'all' } = {}) {
    if (!USE_MOCK_API) return apiClient.get('/admin/places/countries', { params: { status } });
    const db = mockDataService.getDatabase();
    const states = db.states || [];
    const list = (db.countries || [])
      .filter((c) => status === 'all' || c.status === status)
      .map((c) => ({
        ...c,
        stateCount: states.filter((s) => s.countryId === c.id).length,
      }));
    return mockDelay(list, 60);
  },

  async getCountryById(id) {
    const all = await this.getCountries();
    return all.find((c) => c.id === id) || null;
  },

  async getNextCountryCode() {
    const db = mockDataService.getDatabase();
    return masterService.generateCode('CTR', db.countries || []);
  },

  async saveCountry(payload, id = null) {
    const db = mockDataService.getDatabase();
    const list = db.countries || [];
    if (masterService.hasDuplicateName(list, payload.name, id)) {
      throw new Error(`Country "${payload.name.trim()}" already exists.`);
    }
    const code = (payload.code || '').trim().toUpperCase() || (await this.getNextCountryCode());
    if (masterService.hasDuplicateCode(list, code, id)) {
      throw new Error(`Country code "${code}" already exists.`);
    }

    if (id) {
      const updated = { ...list.find((c) => c.id === id), code, name: payload.name.trim(), status: payload.status || 'Active', updatedAt: new Date().toISOString() };
      mockDataService.saveCollection('countries', list.map((c) => (c.id === id ? updated : c)));
      return mockDelay(updated, 80);
    }

    const record = { id: masterService.generateId('CTR'), code, name: payload.name.trim(), status: payload.status || 'Active', createdAt: new Date().toISOString() };
    mockDataService.saveCollection('countries', [...list, record]);
    return mockDelay(record, 80);
  },

  async deleteCountry(id) {
    const db = mockDataService.getDatabase();
    const statesCount = (db.states || []).filter((s) => s.countryId === id).length;
    const accCount = (db.accounts || []).filter((a) => a.countryId === id).length;
    if (statesCount > 0 || accCount > 0) {
      throw new Error(`Cannot delete country: referenced by ${statesCount} state(s) and ${accCount} account(s).`);
    }
    mockDataService.saveCollection('countries', (db.countries || []).filter((c) => c.id !== id));
    return mockDelay({ deleted: true }, 60);
  },

  // ---------------- STATES ----------------
  async getStates({ countryId = '', status = 'all' } = {}) {
    if (!USE_MOCK_API) return apiClient.get('/admin/places/states', { params: { countryId, status } });
    const db = mockDataService.getDatabase();
    const countryMap = Object.fromEntries((db.countries || []).map((c) => [c.id, c]));
    const list = (db.states || [])
      .filter((s) => !countryId || s.countryId === countryId)
      .filter((s) => status === 'all' || s.status === status)
      .map((s) => ({
        ...s,
        countryName: countryMap[s.countryId]?.name || '—',
      }));
    return mockDelay(list, 60);
  },

  async getStateById(id) {
    const all = await this.getStates();
    return all.find((s) => s.id === id) || null;
  },

  async getNextStateCode() {
    const db = mockDataService.getDatabase();
    return masterService.generateCode('ST', db.states || []);
  },

  async saveState(payload, id = null) {
    const db = mockDataService.getDatabase();
    const list = db.states || [];
    if (masterService.hasDuplicateName(list, payload.name, id, (r) => r.countryId === payload.countryId)) {
      throw new Error(`State "${payload.name.trim()}" already exists in the selected country.`);
    }
    const code = (payload.code || '').trim().toUpperCase() || (await this.getNextStateCode());
    if (masterService.hasDuplicateCode(list, code, id, (r) => r.countryId === payload.countryId)) {
      throw new Error(`State code "${code}" already exists in this country.`);
    }

    if (id) {
      const updated = {
        ...list.find((s) => s.id === id),
        code,
        name: payload.name.trim(),
        countryId: payload.countryId,
        gstStateCode: (payload.gstStateCode || '').trim(),
        status: payload.status || 'Active',
        updatedAt: new Date().toISOString(),
      };
      mockDataService.saveCollection('states', list.map((s) => (s.id === id ? updated : s)));
      return mockDelay(updated, 80);
    }

    const record = {
      id: masterService.generateId('ST'),
      code,
      name: payload.name.trim(),
      countryId: payload.countryId,
      gstStateCode: (payload.gstStateCode || '').trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };
    mockDataService.saveCollection('states', [...list, record]);
    return mockDelay(record, 80);
  },

  async deleteState(id) {
    const db = mockDataService.getDatabase();
    const distCount = (db.districts || []).filter((d) => d.stateId === id).length;
    const accCount = (db.accounts || []).filter((a) => a.stateId === id).length;
    if (distCount > 0 || accCount > 0) {
      throw new Error(`Cannot delete state: referenced by ${distCount} district(s) and ${accCount} account(s).`);
    }
    mockDataService.saveCollection('states', (db.states || []).filter((s) => s.id !== id));
    return mockDelay({ deleted: true }, 60);
  },

  // ---------------- DISTRICTS ----------------
  async getDistricts({ countryId = '', stateId = '', status = 'all' } = {}) {
    if (!USE_MOCK_API) return apiClient.get('/admin/places/districts', { params: { countryId, stateId, status } });
    const db = mockDataService.getDatabase();
    const countryMap = Object.fromEntries((db.countries || []).map((c) => [c.id, c]));
    const stateMap = Object.fromEntries((db.states || []).map((s) => [s.id, s]));
    const list = (db.districts || [])
      .filter((d) => !countryId || d.countryId === countryId)
      .filter((d) => !stateId || d.stateId === stateId)
      .filter((d) => status === 'all' || d.status === status)
      .map((d) => ({
        ...d,
        countryName: countryMap[d.countryId]?.name || '—',
        stateName: stateMap[d.stateId]?.name || '—',
      }));
    return mockDelay(list, 60);
  },

  async getDistrictById(id) {
    const all = await this.getDistricts();
    return all.find((d) => d.id === id) || null;
  },

  async getNextDistrictCode() {
    const db = mockDataService.getDatabase();
    return masterService.generateCode('DST', db.districts || []);
  },

  async saveDistrict(payload, id = null) {
    const db = mockDataService.getDatabase();
    const list = db.districts || [];
    if (masterService.hasDuplicateName(list, payload.name, id, (r) => r.stateId === payload.stateId)) {
      throw new Error(`District "${payload.name.trim()}" already exists in the selected state.`);
    }
    const code = (payload.code || '').trim().toUpperCase() || (await this.getNextDistrictCode());
    if (masterService.hasDuplicateCode(list, code, id)) {
      throw new Error(`District code "${code}" already exists.`);
    }

    if (id) {
      const updated = {
        ...list.find((d) => d.id === id),
        code,
        name: payload.name.trim(),
        countryId: payload.countryId,
        stateId: payload.stateId,
        status: payload.status || 'Active',
        updatedAt: new Date().toISOString(),
      };
      mockDataService.saveCollection('districts', list.map((d) => (d.id === id ? updated : d)));
      return mockDelay(updated, 80);
    }

    const record = {
      id: masterService.generateId('DST'),
      code,
      name: payload.name.trim(),
      countryId: payload.countryId,
      stateId: payload.stateId,
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };
    mockDataService.saveCollection('districts', [...list, record]);
    return mockDelay(record, 80);
  },

  async deleteDistrict(id) {
    const db = mockDataService.getDatabase();
    const cityCount = (db.cities || []).filter((c) => c.districtId === id).length;
    const accCount = (db.accounts || []).filter((a) => a.districtId === id).length;
    if (cityCount > 0 || accCount > 0) {
      throw new Error(`Cannot delete district: referenced by ${cityCount} city/cities and ${accCount} account(s).`);
    }
    mockDataService.saveCollection('districts', (db.districts || []).filter((d) => d.id !== id));
    return mockDelay({ deleted: true }, 60);
  },

  // ---------------- CITIES ----------------
  async getCities({ countryId = '', stateId = '', districtId = '', status = 'all' } = {}) {
    if (!USE_MOCK_API) return apiClient.get('/admin/places/cities', { params: { countryId, stateId, districtId, status } });
    const db = mockDataService.getDatabase();
    const countryMap = Object.fromEntries((db.countries || []).map((c) => [c.id, c]));
    const stateMap = Object.fromEntries((db.states || []).map((s) => [s.id, s]));
    const districtMap = Object.fromEntries((db.districts || []).map((d) => [d.id, d]));

    const list = (db.cities || [])
      .filter((c) => !countryId || c.countryId === countryId)
      .filter((c) => !stateId || c.stateId === stateId)
      .filter((c) => !districtId || c.districtId === districtId)
      .filter((c) => status === 'all' || c.status === status)
      .map((c) => ({
        ...c,
        countryName: countryMap[c.countryId]?.name || '—',
        stateName: stateMap[c.stateId]?.name || '—',
        districtName: districtMap[c.districtId]?.name || '—',
      }));
    return mockDelay(list, 60);
  },

  async getCityById(id) {
    const all = await this.getCities();
    return all.find((c) => c.id === id) || null;
  },

  async getNextCityCode() {
    const db = mockDataService.getDatabase();
    return masterService.generateCode('CTY', db.cities || []);
  },

  async saveCity(payload, id = null) {
    const db = mockDataService.getDatabase();
    const list = db.cities || [];
    if (payload.countryId === 'CTR-IN' && payload.pinCode && !isValidIndianPin(payload.pinCode)) {
      throw new Error('Indian PIN Code must be a 6-digit numeric string (e.g., 534201).');
    }
    if (masterService.hasDuplicateName(list, payload.name, id, (r) => r.districtId === payload.districtId)) {
      throw new Error(`City "${payload.name.trim()}" already exists in the selected district.`);
    }
    const code = (payload.code || '').trim().toUpperCase() || (await this.getNextCityCode());
    if (masterService.hasDuplicateCode(list, code, id)) {
      throw new Error(`City code "${code}" already exists.`);
    }

    if (id) {
      const updated = {
        ...list.find((c) => c.id === id),
        code,
        name: payload.name.trim(),
        countryId: payload.countryId,
        stateId: payload.stateId,
        districtId: payload.districtId,
        pinCode: (payload.pinCode || '').trim(),
        status: payload.status || 'Active',
        updatedAt: new Date().toISOString(),
      };
      mockDataService.saveCollection('cities', list.map((c) => (c.id === id ? updated : c)));
      return mockDelay(updated, 80);
    }

    const record = {
      id: masterService.generateId('CTY'),
      code,
      name: payload.name.trim(),
      countryId: payload.countryId,
      stateId: payload.stateId,
      districtId: payload.districtId,
      pinCode: (payload.pinCode || '').trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };
    mockDataService.saveCollection('cities', [...list, record]);
    return mockDelay(record, 80);
  },

  async deleteCity(id) {
    const db = mockDataService.getDatabase();
    const areaCount = (db.areas || []).filter((a) => a.cityId === id).length;
    const accCount = (db.accounts || []).filter((a) => a.cityId === id).length;
    if (areaCount > 0 || accCount > 0) {
      throw new Error(`Cannot delete city: referenced by ${areaCount} area(s) and ${accCount} account(s).`);
    }
    mockDataService.saveCollection('cities', (db.cities || []).filter((c) => c.id !== id));
    return mockDelay({ deleted: true }, 60);
  },

  // ---------------- AREAS ----------------
  async getAreas({ countryId = '', stateId = '', districtId = '', cityId = '', status = 'all' } = {}) {
    if (!USE_MOCK_API) return apiClient.get('/admin/places/areas', { params: { countryId, stateId, districtId, cityId, status } });
    const db = mockDataService.getDatabase();
    const countryMap = Object.fromEntries((db.countries || []).map((c) => [c.id, c]));
    const stateMap = Object.fromEntries((db.states || []).map((s) => [s.id, s]));
    const districtMap = Object.fromEntries((db.districts || []).map((d) => [d.id, d]));
    const cityMap = Object.fromEntries((db.cities || []).map((c) => [c.id, c]));

    const list = (db.areas || [])
      .filter((a) => !countryId || a.countryId === countryId)
      .filter((a) => !stateId || a.stateId === stateId)
      .filter((a) => !districtId || a.districtId === districtId)
      .filter((a) => !cityId || a.cityId === cityId)
      .filter((a) => status === 'all' || a.status === status)
      .map((a) => ({
        ...a,
        countryName: countryMap[a.countryId]?.name || '—',
        stateName: stateMap[a.stateId]?.name || '—',
        districtName: districtMap[a.districtId]?.name || '—',
        cityName: cityMap[a.cityId]?.name || '—',
      }));
    return mockDelay(list, 60);
  },

  async getAreaById(id) {
    const all = await this.getAreas();
    return all.find((a) => a.id === id) || null;
  },

  async getNextAreaCode() {
    const db = mockDataService.getDatabase();
    return masterService.generateCode('ARE', db.areas || []);
  },

  async saveArea(payload, id = null) {
    const db = mockDataService.getDatabase();
    const list = db.areas || [];
    if (payload.countryId === 'CTR-IN' && payload.pinCode && !isValidIndianPin(payload.pinCode)) {
      throw new Error('Indian PIN Code must be a 6-digit numeric string.');
    }
    if (masterService.hasDuplicateName(list, payload.name, id, (r) => r.cityId === payload.cityId)) {
      throw new Error(`Area "${payload.name.trim()}" already exists in the selected city.`);
    }
    const code = (payload.code || '').trim().toUpperCase() || (await this.getNextAreaCode());
    if (masterService.hasDuplicateCode(list, code, id)) {
      throw new Error(`Area code "${code}" already exists.`);
    }

    if (id) {
      const updated = {
        ...list.find((a) => a.id === id),
        code,
        name: payload.name.trim(),
        countryId: payload.countryId,
        stateId: payload.stateId,
        districtId: payload.districtId,
        cityId: payload.cityId,
        pinCode: (payload.pinCode || '').trim(),
        description: (payload.description || '').trim(),
        status: payload.status || 'Active',
        updatedAt: new Date().toISOString(),
      };
      mockDataService.saveCollection('areas', list.map((a) => (a.id === id ? updated : a)));
      return mockDelay(updated, 80);
    }

    const record = {
      id: masterService.generateId('ARE'),
      code,
      name: payload.name.trim(),
      countryId: payload.countryId,
      stateId: payload.stateId,
      districtId: payload.districtId,
      cityId: payload.cityId,
      pinCode: (payload.pinCode || '').trim(),
      description: (payload.description || '').trim(),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString(),
    };
    mockDataService.saveCollection('areas', [...list, record]);
    return mockDelay(record, 80);
  },

  async deleteArea(id) {
    const db = mockDataService.getDatabase();
    const accCount = (db.accounts || []).filter((a) => a.areaId === id).length;
    if (accCount > 0) {
      throw new Error(`Cannot delete area: referenced by ${accCount} account(s).`);
    }
    mockDataService.saveCollection('areas', (db.areas || []).filter((a) => a.id !== id));
    return mockDelay({ deleted: true }, 60);
  },

  async toggleStatus(collectionName, id) {
    return mockDelay(masterService.toggleStatusInCollection(collectionName, id), 60);
  },
};
