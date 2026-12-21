/**
 * Relational Phase 8 Supplier Bills Seed Enrichment & Non-Destructive Migration.
 * Preserves ALL Phase 3 Publisher Bills (PB-101..PB-401) and Channel Bills (CHB-101..CHB-103)
 * with their exact IDs, dates, and netAmounts so Phase 3 Bank Payment allocations & Dashboard
 * Publisher Payables remain 100% consistent.
 */

import {
  DEFAULT_CHANNEL_SUPPLIER_TAX_RATE,
  DEFAULT_PRINT_SUPPLIER_TAX_RATE,
  calculateSupplierTaxBreakdown,
} from '../utils/supplierBillCalculationUtils';
import { roundCurrency } from '../utils/clientBillCalculationUtils';

const COMPANY_HOME_STATE_CODE = {
  KCPL: '37',
  NPMP: '36',
  CAPA: '37',
  DSMA: '37',
};

// Direct mapping from Phase 3 SEED_PUBLISHER_BILLS & SEED_CHANNEL_BILLS to Phase 6 seeded RO IDs
const SEED_SUPPLIER_BILL_TO_RO = {
  'PB-101': 'RO-201',
  'PB-102': 'RO-203',
  'PB-103': 'RO-204',
  'PB-104': 'RO-206',
  'PB-105': 'RO-207',
  'PB-201': 'RO-220',
  'PB-401': 'RO-401',
  'CHB-101': 'RO-202',
  'CHB-102': 'RO-205',
  'CHB-103': 'RO-208',
};

function buildSupplierSnapshot(supplierId, db) {
  const acc = (db.accounts || []).find((a) => a.id === supplierId);
  const legacySup =
    (db.publishers || []).find((p) => p.id === supplierId) ||
    (db.mediaCompanies || []).find((m) => m.id === supplierId);
  const cities = Object.fromEntries((db.cities || []).map((c) => [c.id, c]));
  const states = Object.fromEntries((db.states || []).map((s) => [s.id, s]));

  const name = acc?.name || legacySup?.name || supplierId;
  const city = cities[acc?.cityId]?.name || legacySup?.city || '';
  const stateObj = states[acc?.stateId];
  const supplierState = stateObj?.name || '';
  const stateCode = stateObj?.gstStateCode || (acc?.gstin ? String(acc.gstin).slice(0, 2) : '');
  const addressParts = [acc?.address1, acc?.address2, acc?.address3].filter(Boolean);
  if (city) addressParts.push(city);
  if (acc?.pinCode) addressParts.push(`PIN ${acc.pinCode}`);

  return {
    supplierNameSnapshot: name,
    supplierAddressSnapshot: addressParts.join(', '),
    supplierGstinSnapshot: acc?.gstin || '',
    supplierState,
    stateCode,
    placeOfSupply: supplierState && stateCode ? `${stateCode} - ${supplierState}` : supplierState || city,
    creditDays: Number.isFinite(Number(acc?.creditDays)) ? Number(acc.creditDays) : null,
  };
}

export function upgradeLegacySupplierBill(bill, db, idx = 0) {
  if (bill.lifecycleStatus && Array.isArray(bill.entries) && bill.taxBreakdown) {
    return bill;
  }

  const isElectronic = bill.mediaType === 'Electronic';
  const defaultRate = isElectronic
    ? DEFAULT_CHANNEL_SUPPLIER_TAX_RATE
    : DEFAULT_PRINT_SUPPLIER_TAX_RATE;
  const snap = buildSupplierSnapshot(bill.supplierId, db);
  const homeState = COMPANY_HOME_STATE_CODE[bill.companyId] || '37';
  const taxType = snap.stateCode && snap.stateCode !== homeState ? 'IGST' : 'GST';

  const sourceRoId = bill.releaseOrderId || SEED_SUPPLIER_BILL_TO_RO[bill.id];
  const sourceRo = (db.releaseOrders || []).find((r) => r.id === sourceRoId);
  const pubMap = Object.fromEntries((db.publications || []).map((p) => [p.id, p]));
  const edMap = Object.fromEntries((db.editions || []).map((e) => [e.id, e]));
  const posMap = Object.fromEntries((db.positions || []).map((p) => [p.id, p]));

  const rawNet = roundCurrency(bill.netAmount || 0);
  // Seeded netAmounts equal raw supplier RO amount; back-compute taxable so Recorded netPayable === netAmount
  const taxableAmount = roundCurrency(rawNet / (1 + defaultRate / 100));
  const taxBreakdown = calculateSupplierTaxBreakdown({
    taxType,
    taxPercentage: defaultRate,
    taxableAmount,
  });
  const roundOff = roundCurrency(rawNet - (taxableAmount + taxBreakdown.totalTaxAmount));

  const entries = (sourceRo?.entries || []).map((e, i) => {
    const expectedCost = Number((isElectronic ? e.mediaCompanyValue : e.publisherValue) || 0);
    // Proportionally reconcile legacy netAmount vs historical RO entry expected cost cleanly
    const totalExpected = Math.max(
      1,
      (sourceRo?.entries || []).reduce(
        (s, item) => s + Number((isElectronic ? item.mediaCompanyValue : item.publisherValue) || 0),
        0
      )
    );
    const apportionedActual = roundCurrency((expectedCost / totalExpected) * taxableAmount);
    return {
      id: `SBE-${bill.id}-${i + 1}`,
      supplierBillId: bill.id,
      releaseOrderId: sourceRo.id,
      releaseOrderEntryId: e.id,
      releaseOrderNumber: sourceRo.roNumber,
      sourceOrderId: sourceRo.sourceOrderId || '',
      clientId: sourceRo.clientId,
      mediaType: bill.mediaType,
      publisherId: isElectronic ? '' : bill.supplierId,
      mediaCompanyId: isElectronic ? bill.supplierId : '',
      publicationSnapshot: isElectronic ? '' : pubMap[e.publicationId]?.name || e.publicationName || '—',
      editionSnapshot: isElectronic ? '' : edMap[e.editionId]?.name || e.editionName || '—',
      channelSnapshot: isElectronic ? pubMap[e.channelId]?.name || e.channelName || '—' : '',
      programmeSnapshot: isElectronic ? sourceRo.programmeName || e.category || '—' : '',
      positionSnapshot: posMap[isElectronic ? e.spotId : e.positionId]?.name || '—',
      executionDate: isElectronic ? e.telecastDate : e.publishDate,
      timeFrom: e.telecastTimeFrom || '',
      timeTo: e.telecastTimeTo || '',
      advertisementSize: isElectronic
        ? ''
        : `${e.publisherWidth || e.width || 0} Col × ${e.publisherHeight || e.height || 0} CM (${e.publisherColumnCM || e.totalColumnCM || 0} sq.cm)`,
      duration: isElectronic ? Number(e.mediaCompanyDurationSeconds || e.durationSeconds || 0) : 0,
      rateBasis: isElectronic ? e.mediaCompanyRateBasis || 'Per 10 Seconds' : 'Per Sq.CM',
      expectedSupplierRate: Number((isElectronic ? e.mediaCompanyRate : e.publisherRate) || 0),
      expectedSupplierCost: expectedCost,
      actualSupplierCost: apportionedActual,
      costVariance: roundCurrency(apportionedActual - expectedCost),
      varianceReason: 'Reconciled against historical supplier GST-inclusive seed total.',
      applicableTaxConfiguration: defaultRate,
    };
  });

  const expectedCostTotal = roundCurrency(entries.reduce((s, e) => s + e.expectedSupplierCost, 0));
  const actualGross = roundCurrency(entries.reduce((s, e) => s + e.actualSupplierCost, 0)) || taxableAmount;
  const fyShort = bill.financialYearId === '2025-2026' ? '25-26' : '26-27';
  const refPrefix = isElectronic ? `CB-${fyShort}-` : `PB-${fyShort}-`;

  return {
    ...bill,
    mediaType: bill.mediaType || 'Print',
    supplierType: isElectronic ? 'Media Company' : 'Publisher',
    publisherId: isElectronic ? '' : bill.supplierId,
    mediaCompanyId: isElectronic ? bill.supplierId : '',
    clientId: sourceRo?.clientId || '',
    supplierBillNumber: bill.billNumber,
    supplierReferenceNumber: '',
    internalReferenceNumber: `${refPrefix}${String(idx + 1).padStart(4, '0')}`,
    billDate: bill.transactionDate,
    dueDate: bill.dueDate || bill.transactionDate,
    billReceivedDate: bill.transactionDate,
    supplierInvoiceFinancialYear: bill.financialYearId,
    ...snap,
    expectedCost: expectedCostTotal,
    actualGrossAmount: actualGross,
    costVariance: roundCurrency(actualGross - expectedCostTotal),
    tradeDiscountType: 'NONE',
    tradeDiscountPercentage: 0,
    tradeDiscountAmount: 0,
    additionalDiscountType: 'NONE',
    additionalDiscountPercentage: 0,
    additionalDiscountAmount: 0,
    addlDiscountBase: 'AFTER_TRADE',
    discountAmount: 0,
    boxAndPostage: 0,
    miscellaneousCharges: 0,
    otherCharges: 0,
    boldTickFlag: '',
    taxableAmount,
    taxType,
    taxPercentage: defaultRate,
    taxBreakdown,
    taxAmount: taxBreakdown.totalTaxAmount,
    legacyCessEnabled: false,
    legacyCessAmount: 0,
    roundOffEnabled: Math.abs(roundOff) > 0,
    roundOff,
    netPayable: rawNet,
    netAmount: rawNet,
    supplierInvoiceStatedTotal: rawNet,
    reconciliationDifference: 0,
    reconciliationStatus: 'MATCHED',
    reconciliationReason: '',
    lifecycleStatus: 'Recorded',
    status: 'Recorded',
    attachmentIds: [],
    remarks: 'Migrated historical supplier invoice record.',
    createdBy: 'admin',
    createdAt: `${bill.transactionDate}T12:00:00Z`,
    updatedAt: `${bill.transactionDate}T12:00:00Z`,
    recordedBy: 'admin',
    recordedAt: `${bill.transactionDate}T12:00:00Z`,
    cancelledAt: null,
    cancellationReason: '',
    entries,
  };
}

export const SEED_DRAFT_SUPPLIER_BILLS = {
  print: [
    {
      id: 'PB-DRAFT-1',
      companyId: 'KCPL',
      branchId: 'BHIMAVARAM',
      financialYearId: '2026-2027',
      supplierInvoiceFinancialYear: '2026-2027',
      mediaType: 'Print',
      supplierType: 'Publisher',
      supplierId: 'SUP-P1',
      publisherId: 'SUP-P1',
      mediaCompanyId: '',
      clientId: 'CL-01',
      billNumber: 'USH/26-27/DRAFT-1',
      supplierBillNumber: 'USH/26-27/DRAFT-1',
      supplierReferenceNumber: 'REF-USH-1088',
      internalReferenceNumber: 'PB-DRAFT-01',
      transactionDate: '2026-12-01',
      billDate: '2026-12-01',
      dueDate: '2026-12-31',
      billReceivedDate: '2026-12-01',
      supplierNameSnapshot: 'Ushodaya Enterprises Pvt Ltd',
      supplierAddressSnapshot: 'Eenadu Complex, Somajiguda, Hyderabad, PIN 500082',
      supplierGstinSnapshot: '36AAACU1234A1Z1',
      supplierState: 'Telangana',
      stateCode: '36',
      placeOfSupply: '36 - Telangana',
      expectedCost: 123000,
      actualGrossAmount: 123000,
      costVariance: 0,
      tradeDiscountType: 'NONE',
      tradeDiscountPercentage: 0,
      tradeDiscountAmount: 0,
      additionalDiscountType: 'NONE',
      additionalDiscountPercentage: 0,
      additionalDiscountAmount: 0,
      addlDiscountBase: 'AFTER_TRADE',
      discountAmount: 0,
      boxAndPostage: 0,
      miscellaneousCharges: 0,
      otherCharges: 0,
      boldTickFlag: '',
      taxableAmount: 123000,
      taxType: 'GST',
      taxPercentage: 5,
      taxBreakdown: {
        taxType: 'GST',
        taxPercentage: 5,
        cgstRate: 2.5,
        sgstRate: 2.5,
        igstRate: 0,
        cgstAmount: 3075,
        sgstAmount: 3075,
        igstAmount: 0,
        totalTaxAmount: 6150,
        isMixedLineRates: false,
        groups: [],
      },
      taxAmount: 6150,
      legacyCessEnabled: false,
      legacyCessAmount: 0,
      roundOffEnabled: true,
      roundOff: 0,
      netPayable: 129150,
      netAmount: 129150,
      supplierInvoiceStatedTotal: 129150,
      reconciliationDifference: 0,
      reconciliationStatus: 'MATCHED',
      reconciliationReason: '',
      lifecycleStatus: 'Draft',
      status: 'Draft',
      attachmentIds: [],
      remarks: 'Staged Draft Publisher Bill for RO-209 verification.',
      createdBy: 'admin',
      createdAt: '2026-12-01T15:00:00Z',
      updatedAt: '2026-12-01T15:00:00Z',
      recordedBy: '',
      recordedAt: null,
      cancelledAt: null,
      cancellationReason: '',
      entries: [
        {
          id: 'SBE-PB-DRAFT-1-1',
          supplierBillId: 'PB-DRAFT-1',
          releaseOrderId: 'RO-209',
          releaseOrderEntryId: 'ROE-P-209',
          releaseOrderNumber: 'BHM-26-27/1088',
          sourceOrderId: 'OF-01',
          clientId: 'CL-01',
          mediaType: 'Print',
          publisherId: 'SUP-P1',
          mediaCompanyId: '',
          publicationSnapshot: 'Eenadu Daily',
          editionSnapshot: 'West Godavari Main',
          positionSnapshot: 'Front Page',
          executionDate: '2026-11-29',
          advertisementSize: '4 Col × 15 CM (60 sq.cm)',
          duration: 0,
          rateBasis: 'Per Sq.CM',
          expectedSupplierRate: 2050,
          expectedSupplierCost: 123000,
          actualSupplierCost: 123000,
          costVariance: 0,
          varianceReason: '',
          applicableTaxConfiguration: 5,
        },
      ],
    },
  ],
  electronic: [],
};
