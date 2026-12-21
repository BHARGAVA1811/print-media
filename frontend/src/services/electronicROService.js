import { releaseOrderService } from './releaseOrderService';
import {
  calculateElectronicEntry,
  calculateElectronicOrderTotals,
  isDateWithinFinancialYear,
  validateTelecastTimeRange,
} from '../utils/orderCalculationUtils';

export function validateElectronicROEntry(entry = {}, selectedProgramme = null) {
  if (!entry.telecastDate) throw new Error('Telecast Date is required.');
  const timeErr = validateTelecastTimeRange(
    entry.telecastTimeFrom,
    entry.telecastTimeTo,
    Boolean(entry.isNextDay)
  );
  if (timeErr) throw new Error(timeErr);
  if (!entry.channelId) throw new Error('Channel is required.');
  if (!entry.spotId) throw new Error('Spot is required.');

  if (
    selectedProgramme &&
    selectedProgramme.publicationId &&
    selectedProgramme.publicationId !== entry.channelId
  ) {
    throw new Error(
      `Programme "${selectedProgramme.name}" belongs to another channel and conflicts with this entry's channel.`
    );
  }

  const duration = Number(entry.durationSeconds);
  const clientRate = Number(entry.clientRate);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error('Client Duration (seconds) must be > 0.');
  }
  if (!Number.isFinite(clientRate) || clientRate < 0) {
    throw new Error('Client Rate cannot be negative.');
  }

  const mcDuration = Number(entry.mediaCompanyDurationSeconds || 0);
  const mcRate = Number(entry.mediaCompanyRate || 0);
  if (mcDuration < 0 || mcRate < 0 || Number(entry.designCharges || 0) < 0) {
    throw new Error('Media Company Duration, Rate, and Design Charges cannot be negative.');
  }
}

export function validateElectronicRO(ro = {}, programmesList = []) {
  if (!ro.companyId) throw new Error('Company is required.');
  if (!ro.branchId) throw new Error('Branch is required.');
  if (!ro.clientId) throw new Error('Client is required.');
  if (!ro.supplierAccountId) throw new Error('Channel Account (Media Company) is required.');
  if (!ro.executiveId) throw new Error('Executive is required.');
  if (!ro.roDate) throw new Error('RO Date is required.');
  if (!isDateWithinFinancialYear(ro.roDate, ro.financialYearId)) {
    throw new Error(`RO Date must fall within Financial Year ${ro.financialYearId}.`);
  }
  if (!Array.isArray(ro.entries) || ro.entries.length === 0) {
    throw new Error('Add or import at least one Telecast Entry before issuing this Release Order.');
  }

  const selectedProgramme = ro.programmeId
    ? programmesList.find((p) => p.id === ro.programmeId) || null
    : null;

  for (const e of ro.entries) {
    validateElectronicROEntry(e, selectedProgramme);
  }
}

export const electronicROService = {
  getElectronicROs(scope = {}) {
    return releaseOrderService.getReleaseOrders({ ...scope, mediaType: 'Electronic' });
  },

  getById(id, companyId) {
    return releaseOrderService.getReleaseOrderById(id, companyId);
  },

  saveDraft(payload, existingId = null) {
    const entries = (payload.entries || []).map((e) => calculateElectronicEntry(e));
    const derivedChannel = payload.publicationId || entries[0]?.channelId || '';
    return releaseOrderService.saveDraft(
      { ...payload, mediaType: 'Electronic', publicationId: derivedChannel, entries },
      existingId
    );
  },

  issueRO(payload, existingId = null, programmesList = []) {
    const entries = (payload.entries || []).map((e) => calculateElectronicEntry(e));
    const derivedChannel = payload.publicationId || entries[0]?.channelId || '';
    return releaseOrderService.issueReleaseOrder(
      { ...payload, mediaType: 'Electronic', publicationId: derivedChannel, entries },
      existingId,
      (p) => validateElectronicRO(p, programmesList)
    );
  },

  calculateEntry: calculateElectronicEntry,
  calculateTotals: calculateElectronicOrderTotals,
  duplicateRO: releaseOrderService.duplicateReleaseOrder,
  cancelRO: releaseOrderService.cancelReleaseOrder,
  deleteDraft: releaseOrderService.deleteDraft,
};
