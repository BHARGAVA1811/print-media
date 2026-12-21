import { documentAdapterService } from './documentAdapterService';
import { documentSettingsService } from './documentSettingsService';
import { printService } from './printService';
import { pdfService } from './pdfService';
import { exportService } from './exportService';
import { validateNormalizedDocument } from '../../utils/documents/documentValidationUtils';

export const documentService = {
  getDocumentById(documentType, documentId, context = {}) {
    return documentAdapterService.normalizeDocument({
      documentType,
      documentId,
      ...context,
    });
  },

  getDocumentData(params = {}) {
    return documentAdapterService.normalizeDocument(params);
  },

  getDocumentTemplate(documentType, companyId, overrideTemplateId = '') {
    return documentSettingsService.resolveTemplateId(documentType, companyId, overrideTemplateId);
  },

  getDocumentSettings(companyId) {
    return documentSettingsService.getDocumentSettings(companyId);
  },

  updateDocumentSettings(companyId, patch) {
    return documentSettingsService.updateDocumentSettings(companyId, patch);
  },

  getCompanyBranding(companyId) {
    return documentSettingsService.getCompanyBranding(companyId);
  },

  getAvailableTemplates() {
    return documentSettingsService.getAvailableTemplates();
  },

  resetDocumentSettings(companyId) {
    return documentSettingsService.resetDocumentSettings(companyId);
  },

  async getDocumentPreview(params = {}) {
    const doc = await documentAdapterService.normalizeDocument(params);
    const settings = await documentSettingsService.getDocumentSettings(doc.companyId);
    const templateId = documentSettingsService.resolveTemplateId(
      doc.documentType,
      doc.companyId,
      params.templateId
    );
    return {
      document: doc,
      settings,
      templateId,
      validation: validateNormalizedDocument(doc),
    };
  },

  printDocument(options = {}) {
    const perms = documentSettingsService.getDocumentPermissions();
    if (!perms.canPrintDocuments) {
      throw new Error('You do not have permission to print documents.');
    }
    printService.printDocument(options);
  },

  downloadDocumentPDF(canonicalDoc, options = {}) {
    return pdfService.downloadDocumentPDF(canonicalDoc, options);
  },

  exportReportCSV(params = {}) {
    return exportService.exportReportCSV(params);
  },

  exportReportExcel(params = {}) {
    return exportService.exportReportExcel(params);
  },

  validateDocumentData(doc) {
    return validateNormalizedDocument(doc);
  },
};
