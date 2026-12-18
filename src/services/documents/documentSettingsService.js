import apiClient, { USE_MOCK_API, mockDelay } from '../apiClient';
import { mockDataService } from '../mockDataService';
import { authService } from '../authService';
import {
  TEMPLATE_CATALOG,
  buildDefaultCompanyDocumentSettings,
} from '../../mock/documentSettingsData';
import { validateSafeImageDataUrl } from '../../utils/documents/documentValidationUtils';

const COL = 'documentSettings';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export function resolveTemplateCategory(documentType = '') {
  if (['print-invoice', 'electronic-invoice', 'credit-note', 'debit-note'].includes(documentType)) {
    return 'invoice';
  }
  if (['print-ro', 'electronic-ro'].includes(documentType)) {
    return 'releaseOrder';
  }
  if (['print-order', 'electronic-order'].includes(documentType)) {
    return 'orderForm';
  }
  if (['publisher-bill', 'channel-bill'].includes(documentType)) {
    return 'supplierBill';
  }
  if (documentType === 'recovery-receipt') {
    return 'receipt';
  }
  if (['cash-receipt', 'bank-deposit', 'cash-payment', 'bank-payment'].includes(documentType)) {
    return 'voucher';
  }
  if (['payslip', 'attendance-report', 'leave-report'].includes(documentType)) {
    return 'payroll';
  }
  return 'report';
}

export const documentSettingsService = {
  getDocumentPermissions(user = null) {
    const activeUser = user || authService.getStoredSession();
    const role = String(activeUser?.role || 'Viewer').toLowerCase();
    const isAdmin =
      role.includes('admin') || role.includes('manager') || role.includes('accounts') || role.includes('billing');
    const isRestrictedViewer = role === 'guest' || role === 'readonly';

    return {
      canViewDocuments: Boolean(activeUser),
      canPrintDocuments: Boolean(activeUser) && !isRestrictedViewer,
      canDownloadDocuments: Boolean(activeUser) && !isRestrictedViewer,
      canExportReports: Boolean(activeUser) && !isRestrictedViewer,
      canViewInternalCommercials: Boolean(activeUser) && isAdmin,
      canViewPayrollDocuments: Boolean(activeUser) && isAdmin,
      canManageDocumentSettings: Boolean(activeUser) && (role.includes('admin') || role.includes('manager')),
      canManageBranding: Boolean(activeUser) && (role.includes('admin') || role.includes('manager')),
      canManageSignatures: Boolean(activeUser) && (role.includes('admin') || role.includes('manager')),
    };
  },

  getDocumentSettingsSync(companyId = 'KCPL') {
    const db = mockDataService.getDatabase();
    const companies = mockDataService.getCompanies();
    const comp = companies.find((c) => c.id === companyId) || companies[0];
    const defaults = buildDefaultCompanyDocumentSettings(comp);
    const saved = (db[COL] || []).find((s) => s.companyId === comp?.id);
    if (!saved) return defaults;

    return {
      ...defaults,
      ...saved,
      branding: {
        ...defaults.branding,
        ...(saved.branding || {}),
        bankDetails: {
          ...defaults.branding.bankDetails,
          ...(saved.branding?.bankDetails || {}),
        },
      },
      templates: {
        ...defaults.templates,
        ...(saved.templates || {}),
      },
      page: {
        ...defaults.page,
        ...(saved.page || {}),
        marginsMm: {
          ...defaults.page.marginsMm,
          ...(saved.page?.marginsMm || {}),
        },
      },
      headerFooter: {
        ...defaults.headerFooter,
        ...(saved.headerFooter || {}),
      },
      terms: {
        ...defaults.terms,
        ...(saved.terms || {}),
      },
    };
  },

  async getDocumentSettings(companyId = 'KCPL') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/settings/documents/${companyId}`);
    }
    return mockDelay(this.getDocumentSettingsSync(companyId), 30);
  },

  async updateDocumentSettings(companyId = 'KCPL', nextSettings = {}) {
    if (!USE_MOCK_API) {
      return apiClient.put(`/settings/documents/${companyId}`, nextSettings);
    }

    const perms = this.getDocumentPermissions();
    if (!perms.canManageDocumentSettings) {
      throw new Error('You do not have permission to update document settings.');
    }

    const cur = this.getDocumentSettingsSync(companyId);
    const merged = {
      ...cur,
      ...nextSettings,
      id: `DOCSET-${companyId}`,
      companyId,
      branding: {
        ...cur.branding,
        ...(nextSettings.branding || {}),
        logoDataUrl: validateSafeImageDataUrl(
          nextSettings.branding?.logoDataUrl !== undefined
            ? nextSettings.branding.logoDataUrl
            : cur.branding.logoDataUrl
        ),
        signatureDataUrl: validateSafeImageDataUrl(
          nextSettings.branding?.signatureDataUrl !== undefined
            ? nextSettings.branding.signatureDataUrl
            : cur.branding.signatureDataUrl
        ),
        bankDetails: {
          ...cur.branding.bankDetails,
          ...(nextSettings.branding?.bankDetails || {}),
        },
      },
      templates: {
        ...cur.templates,
        ...(nextSettings.templates || {}),
      },
      page: {
        ...cur.page,
        ...(nextSettings.page || {}),
        marginsMm: {
          ...cur.page.marginsMm,
          ...(nextSettings.page?.marginsMm || {}),
        },
      },
      headerFooter: {
        ...cur.headerFooter,
        ...(nextSettings.headerFooter || {}),
      },
      terms: {
        ...cur.terms,
        ...(nextSettings.terms || {}),
      },
      updatedBy: getActor(),
      updatedAt: new Date().toISOString(),
    };

    try {
      mockDataService.updateDatabase((db) => {
        const list = db[COL] || [];
        const exists = list.some((s) => s.companyId === companyId);
        return {
          ...db,
          [COL]: exists
            ? list.map((s) => (s.companyId === companyId ? merged : s))
            : [...list, merged],
        };
      });
    } catch (err) {
      throw new Error(
        err?.name === 'QuotaExceededError'
          ? 'Browser storage quota exceeded. Remove or compress uploaded branding images cleanly.'
          : err.message || 'Failed to persist document settings.'
      );
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('doc-settings-changed', { detail: merged }));
    }
    return mockDelay(merged, 40);
  },

  async resetDocumentSettings(companyId = 'KCPL') {
    const perms = this.getDocumentPermissions();
    if (!perms.canManageDocumentSettings) {
      throw new Error('You do not have permission to reset document settings.');
    }
    const companies = mockDataService.getCompanies();
    const comp = companies.find((c) => c.id === companyId) || companies[0];
    const defaults = buildDefaultCompanyDocumentSettings(comp);
    mockDataService.updateDatabase((db) => {
      const list = db[COL] || [];
      const exists = list.some((s) => s.companyId === companyId);
      return {
        ...db,
        [COL]: exists
          ? list.map((s) => (s.companyId === companyId ? defaults : s))
          : [...list, defaults],
      };
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('doc-settings-changed', { detail: defaults }));
    }
    return mockDelay(defaults, 35);
  },

  async getCompanyBranding(companyId = 'KCPL') {
    const settings = this.getDocumentSettingsSync(companyId);
    return mockDelay(settings.branding, 25);
  },

  async getAvailableTemplates() {
    return mockDelay(TEMPLATE_CATALOG, 20);
  },

  resolveTemplateId(documentType = '', companyId = 'KCPL', overrideTemplateId = '') {
    if (overrideTemplateId) return overrideTemplateId;
    const settings = this.getDocumentSettingsSync(companyId);
    const cat = resolveTemplateCategory(documentType);
    return settings.templates?.[cat] || 'corporate-blue';
  },
};
