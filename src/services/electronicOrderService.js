import { orderService } from './orderService';
import {
  calculateElectronicEntry,
  calculateElectronicOrderTotals,
  isDateWithinFinancialYear,
} from '../utils/orderCalculationUtils';

export function buildElectronicDuplicateKey(entry = {}) {
  return [
    entry.channelId || '',
    entry.telecastDate || '',
    entry.telecastTime || '',
    entry.spotId || '',
    Number(entry.durationSeconds || 0),
  ].join('|');
}

export function validateElectronicEntry(entry = {}, expectedProgramme = null) {
  if (!entry.telecastDate) throw new Error('Telecast Date is required.');
  if (!entry.telecastTime) throw new Error('Telecast Time is required.');
  if (!entry.channelId) throw new Error('Channel is required.');
  if (!entry.spotId) throw new Error('Spot is required.');

  if (expectedProgramme && expectedProgramme.publicationId && expectedProgramme.publicationId !== entry.channelId) {
    throw new Error(
      `Programme "${expectedProgramme.name}" belongs to another channel and cannot be paired with this entry's channel.`
    );
  }

  const duration = Number(entry.durationSeconds);
  const clientRate = Number(entry.clientRate);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error('Client Duration (seconds) must be greater than 0.');
  }
  if (!Number.isFinite(clientRate) || clientRate < 0) {
    throw new Error('Client Rate must be 0 or greater.');
  }

  const mcDuration = Number(entry.mediaCompanyDurationSeconds || 0);
  const mcRate = Number(entry.mediaCompanyRate || 0);
  const designCharges = Number(entry.designCharges || 0);
  if (mcDuration < 0 || mcRate < 0 || designCharges < 0) {
    throw new Error('Media Company Duration, Rate, and Design Charges cannot be negative.');
  }
}

export function validateElectronicOrder(order = {}, programmesList = []) {
  if (!order.companyId) throw new Error('Company is required.');
  if (!order.branchId) throw new Error('Branch is required.');
  if (!order.clientId) throw new Error('Client is required.');
  if (!order.supplierAccountId) throw new Error('Channel Account (Media Company) is required.');
  if (!order.executiveId) throw new Error('Executive is required.');
  if (!order.orderDate) throw new Error('Order Date is required.');
  if (!isDateWithinFinancialYear(order.orderDate, order.financialYearId)) {
    throw new Error(`Order Date must fall within Financial Year ${order.financialYearId}.`);
  }
  if (!Array.isArray(order.entries) || order.entries.length === 0) {
    throw new Error('Add at least one Telecast Entry before saving a confirmed Electronic Order.');
  }

  const selectedProgramme = order.programmeId
    ? programmesList.find((p) => p.id === order.programmeId) || null
    : null;

  for (const entry of order.entries) {
    validateElectronicEntry(entry, selectedProgramme);
  }
}

export const electronicOrderService = {
  getOrders(scope = {}) {
    return orderService.getOrderForms({ ...scope, mediaType: 'Electronic' });
  },

  getOrderById(id, companyId) {
    return orderService.getOrderById(id, companyId);
  },

  saveDraft(payload, existingId = null) {
    const entries = (payload.entries || []).map((e) => calculateElectronicEntry(e));
    const derivedChannel = payload.publicationId || entries[0]?.channelId || '';
    return orderService.saveDraft(
      { ...payload, mediaType: 'Electronic', publicationId: derivedChannel, entries },
      existingId
    );
  },

  confirmOrder(payload, existingId = null, programmesList = []) {
    const entries = (payload.entries || []).map((e) => calculateElectronicEntry(e));
    const derivedChannel = payload.publicationId || entries[0]?.channelId || '';
    return orderService.confirmOrder(
      { ...payload, mediaType: 'Electronic', publicationId: derivedChannel, entries },
      existingId,
      (p) => validateElectronicOrder(p, programmesList)
    );
  },

  calculateEntry: calculateElectronicEntry,
  calculateTotals: calculateElectronicOrderTotals,
  duplicateOrder: orderService.duplicateOrder,
  cancelOrder: orderService.cancelOrder,
  deleteDraft: orderService.deleteDraft,
  checkReleaseOrderDependencies: orderService.checkReleaseOrderDependencies,
  getEligibleEntries(scope = {}) {
    return orderService.getEligibleConfirmedEntries({ ...scope, mediaType: 'Electronic' });
  },
};
