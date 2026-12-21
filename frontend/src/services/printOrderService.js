import { orderService } from './orderService';
import {
  calculatePrintEntry,
  calculatePrintOrderTotals,
  isDateWithinFinancialYear,
} from '../utils/orderCalculationUtils';

export function buildPrintDuplicateKey(entry = {}) {
  return [
    entry.publicationId || '',
    entry.publishDate || '',
    entry.editionId || '',
    entry.positionId || '',
    entry.languageId || '',
    Number(entry.width || 0),
    Number(entry.height || 0),
  ].join('|');
}

export function validatePrintEntry(entry = {}) {
  if (!entry.publishDate) throw new Error('Publish Date is required.');
  if (!entry.publicationId) throw new Error('Publication is required.');
  if (!entry.editionId) throw new Error('Edition is required.');
  if (!entry.positionId) throw new Error('Position is required.');
  if (!entry.languageId) throw new Error('Language is required.');

  const width = Number(entry.width);
  const height = Number(entry.height);
  const clientRate = Number(entry.clientRate);
  if (!Number.isFinite(width) || width <= 0) {
    throw new Error('Size Width (Cols) must be greater than 0.');
  }
  if (!Number.isFinite(height) || height <= 0) {
    throw new Error('Size Height (CM) must be greater than 0.');
  }
  if (!Number.isFinite(clientRate) || clientRate < 0) {
    throw new Error('Rate per Column CM must be 0 or greater.');
  }
  const extraPct = Number(entry.extraPercentage || 0);
  if (!Number.isFinite(extraPct) || extraPct < 0 || extraPct > 500) {
    throw new Error('Extra % must be between 0 and 500.');
  }
  const designCharges = Number(entry.designCharges || 0);
  const pubCols = Number(entry.publisherColumnCM || 0);
  const pubRate = Number(entry.publisherRate || 0);
  if (designCharges < 0 || pubCols < 0 || pubRate < 0) {
    throw new Error('Design Charges, Publisher Column CM, and Publisher Rate cannot be negative.');
  }
}

export function validatePrintOrder(order = {}) {
  if (!order.companyId) throw new Error('Company is required.');
  if (!order.branchId) throw new Error('Branch is required.');
  if (!order.clientId) throw new Error('Client is required.');
  if (!order.supplierAccountId) throw new Error('Publisher is required.');
  if (!order.publicationId) throw new Error('Publication is required.');
  if (!order.executiveId) throw new Error('Executive is required.');
  if (!order.orderDate) throw new Error('Order Date is required.');
  if (!isDateWithinFinancialYear(order.orderDate, order.financialYearId)) {
    throw new Error(`Order Date must fall within Financial Year ${order.financialYearId}.`);
  }
  if (!Array.isArray(order.entries) || order.entries.length === 0) {
    throw new Error('Add at least one Publication Entry before saving a confirmed Print Order.');
  }
  for (const entry of order.entries) {
    validatePrintEntry({ ...entry, publicationId: entry.publicationId || order.publicationId });
  }
}

export const printOrderService = {
  getOrders(scope = {}) {
    return orderService.getOrderForms({ ...scope, mediaType: 'Print' });
  },

  getOrderById(id, companyId) {
    return orderService.getOrderById(id, companyId);
  },

  saveDraft(payload, existingId = null) {
    const entries = (payload.entries || []).map((e) =>
      calculatePrintEntry({ ...e, publicationId: e.publicationId || payload.publicationId })
    );
    return orderService.saveDraft({ ...payload, mediaType: 'Print', entries }, existingId);
  },

  confirmOrder(payload, existingId = null) {
    const entries = (payload.entries || []).map((e) =>
      calculatePrintEntry({ ...e, publicationId: e.publicationId || payload.publicationId })
    );
    return orderService.confirmOrder(
      { ...payload, mediaType: 'Print', entries },
      existingId,
      validatePrintOrder
    );
  },

  calculateEntry: calculatePrintEntry,
  calculateTotals: calculatePrintOrderTotals,
  duplicateOrder: orderService.duplicateOrder,
  cancelOrder: orderService.cancelOrder,
  deleteDraft: orderService.deleteDraft,
  checkReleaseOrderDependencies: orderService.checkReleaseOrderDependencies,
  getEligibleEntries(scope = {}) {
    return orderService.getEligibleConfirmedEntries({ ...scope, mediaType: 'Print' });
  },
};
