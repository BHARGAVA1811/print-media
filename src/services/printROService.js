import { releaseOrderService } from './releaseOrderService';
import {
  calculatePrintEntry,
  calculatePrintOrderTotals,
  calculatePrintPublisherColCM,
  isDateWithinFinancialYear,
} from '../utils/orderCalculationUtils';

export function validatePrintROEntry(entry = {}) {
  if (!entry.publishDate) throw new Error('Publish Date is required.');
  if (!entry.publicationId) throw new Error('Publication is required.');
  if (!entry.editionId) throw new Error('Edition is required.');
  if (!entry.positionId) throw new Error('Position is required.');
  if (!entry.languageId) throw new Error('Language is required.');

  const width = Number(entry.width);
  const height = Number(entry.height);
  const clientRate = Number(entry.clientRate);
  if (!Number.isFinite(width) || width <= 0) throw new Error('Client Width (Cols) must be > 0.');
  if (!Number.isFinite(height) || height <= 0) throw new Error('Client Height (CM) must be > 0.');
  if (!Number.isFinite(clientRate) || clientRate < 0) throw new Error('Rate per Col CM cannot be negative.');

  const pubCols = calculatePrintPublisherColCM(entry);
  if (pubCols < 0 || Number(entry.publisherRate || 0) < 0) {
    throw new Error('Publisher dimensions and rate cannot be negative.');
  }
}

export function validatePrintRO(ro = {}) {
  if (!ro.companyId) throw new Error('Company is required.');
  if (!ro.branchId) throw new Error('Branch is required.');
  if (!ro.clientId) throw new Error('Client is required.');
  if (!ro.supplierAccountId) throw new Error('Publisher is required.');
  if (!ro.publicationId) throw new Error('Publication is required.');
  if (!ro.executiveId) throw new Error('Executive is required.');
  if (!ro.roDate) throw new Error('RO Date is required.');
  if (!isDateWithinFinancialYear(ro.roDate, ro.financialYearId)) {
    throw new Error(`RO Date must fall within Financial Year ${ro.financialYearId}.`);
  }
  if (!Array.isArray(ro.entries) || ro.entries.length === 0) {
    throw new Error('Add or import at least one Publication Entry before issuing this Release Order.');
  }
  for (const e of ro.entries) {
    validatePrintROEntry({ ...e, publicationId: e.publicationId || ro.publicationId });
  }
}

export const printROService = {
  getPrintROs(scope = {}) {
    return releaseOrderService.getReleaseOrders({ ...scope, mediaType: 'Print' });
  },

  getById(id, companyId) {
    return releaseOrderService.getReleaseOrderById(id, companyId);
  },

  saveDraft(payload, existingId = null) {
    const entries = (payload.entries || []).map((e) =>
      calculatePrintEntry({
        ...e,
        publicationId: e.publicationId || payload.publicationId,
        publisherColumnCM: calculatePrintPublisherColCM(e),
      })
    );
    return releaseOrderService.saveDraft({ ...payload, mediaType: 'Print', entries }, existingId);
  },

  issueRO(payload, existingId = null) {
    const entries = (payload.entries || []).map((e) =>
      calculatePrintEntry({
        ...e,
        publicationId: e.publicationId || payload.publicationId,
        publisherColumnCM: calculatePrintPublisherColCM(e),
      })
    );
    return releaseOrderService.issueReleaseOrder(
      { ...payload, mediaType: 'Print', entries },
      existingId,
      validatePrintRO
    );
  },

  calculateEntry: (entry) =>
    calculatePrintEntry({
      ...entry,
      publisherColumnCM: calculatePrintPublisherColCM(entry),
    }),
  calculateTotals: calculatePrintOrderTotals,
  duplicateRO: releaseOrderService.duplicateReleaseOrder,
  cancelRO: releaseOrderService.cancelReleaseOrder,
  deleteDraft: releaseOrderService.deleteDraft,
};
