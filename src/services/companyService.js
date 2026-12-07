import apiClient, { mockDelay } from './apiClient';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { companyAdapter } from '../adapters/companyAdapter';
import { MOCK_COMPANIES, MOCK_FINANCIAL_YEARS } from '../mock/companies';
import { MOCK_BRANCHES } from '../mock/branches';
import { storage } from '../utils/storage';

const COMPANY_KEY = 'selected_company';
const FY_KEY = 'selected_fy';
const BRANCH_KEY = 'active_branch';

export const companyService = {
  getStoredCompany() {
    return storage.get(COMPANY_KEY, null);
  },

  saveCompany(company) {
    if (company) {
      storage.set(COMPANY_KEY, company);
    } else {
      storage.remove(COMPANY_KEY);
    }
  },

  getStoredFinancialYear() {
    return storage.get(FY_KEY, null);
  },

  saveFinancialYear(fy) {
    if (fy) {
      storage.set(FY_KEY, fy);
    } else {
      storage.remove(FY_KEY);
    }
  },

  getStoredBranch() {
    return storage.get(BRANCH_KEY, MOCK_BRANCHES[0].name);
  },

  saveBranch(branchName) {
    storage.set(BRANCH_KEY, branchName);
  },

  clearContext() {
    storage.remove(COMPANY_KEY);
    storage.remove(FY_KEY);
  },

  async getCompanies() {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(MOCK_COMPANIES, 100),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.companies);
        return Array.isArray(res) ? res.map((c) => companyAdapter.fromCompanyDto(c)) : res;
      },
    });
  },

  async getFinancialYears() {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(MOCK_FINANCIAL_YEARS, 100),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.financialYears);
        return Array.isArray(res) ? res.map((fy) => companyAdapter.fromFinancialYearDto(fy)) : res;
      },
    });
  },

  async getBranches() {
    return dataProvider.dispatch({
      mockHandler: () => mockDelay(MOCK_BRANCHES, 100),
      httpHandler: async () => {
        const res = await apiClient.get(API_ENDPOINTS.context.branches);
        return Array.isArray(res) ? res.map((b) => companyAdapter.fromBranchDto(b)) : res;
      },
    });
  },

  async selectCompanyAndYear({ companyId, fyId, branchId }) {
    return dataProvider.dispatch({
      mockHandler: () => {
        const company = MOCK_COMPANIES.find((c) => c.id === companyId);
        const fy = MOCK_FINANCIAL_YEARS.find((f) => f.id === fyId);
        if (!company || !fy) {
          throw new Error('Please select both a valid Company and Financial Year.');
        }
        this.saveCompany(company);
        this.saveFinancialYear(fy);
        return mockDelay({ company, fy }, 220);
      },
      httpHandler: () =>
        apiClient.post(
          API_ENDPOINTS.context.selectContext,
          companyAdapter.toSelectContextRequest({ companyId, fyId, branchId })
        ),
    });
  },
};
