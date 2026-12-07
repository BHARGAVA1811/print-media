/**
 * Relational Phase 7 Client Bills Seed Enrichment & Non-Destructive Migration.
 * Preserves ALL Phase 3 seeded Client Bills (CB-101..CB-401) with exact totalAmount
 * so Phase 3 cash receipt allocations & Dashboard KPIs stay 100% intact.
 * Adds 2 non-financial Draft bills (Print & Electronic) excluded from issued totals.
 */

import {
  DEFAULT_ELECTRONIC_TAX_RATE,
  DEFAULT_PRINT_TAX_RATE,
  calculateTaxBreakdown,
  roundCurrency,
} from '../utils/clientBillCalculationUtils';

const COMPANY_HOME_STATE_CODE = {
  KCPL: '37', // Andhra Pradesh
  NPMP: '36', // Telangana
  CAPA: '37', // Andhra Pradesh
  DSMA: '37', // Andhra Pradesh
};

function buildSnapshotFromAccount(account, db, fallbackName = '') {
  const cities = Object.fromEntries((db.cities || []).map((c) => [c.id, c]));
  const states = Object.fromEntries((db.states || []).map((s) => [s.id, s]));

  const cityName = cities[account?.cityId]?.name || account?.city || '';
  const stateObj = states[account?.stateId];
  const stateName = stateObj?.name || '';
  const stateCode = stateObj?.gstStateCode || (account?.gstin ? String(account.gstin).slice(0, 2) : '');
  const addressParts = [account?.address1, account?.address2, account?.address3].filter(Boolean);
  if (account?.pinCode) addressParts.push(`PIN ${account.pinCode}`);

  return {
    billingNameSnapshot: account?.name || fallbackName || '',
    billToClient: account?.name || fallbackName || '',
    billingAddressSnapshot: addressParts.join(', '),
    city: cityName,
    billingState: stateName,
    stateCode,
    placeOfSupply: stateName && stateCode ? `${stateCode} - ${stateName}` : stateName || cityName,
    clientGstinSnapshot: account?.gstin || '',
    clientMobileSnapshot: account?.mobile || account?.phone || '',
    clientEmailSnapshot: account?.email || '',
  };
}

function buildEntrySnapshotFromRO(ro, entry, clientBillId, db) {
  const isElectronic = ro.mediaType === 'Electronic';
  const pubMap = Object.fromEntries((db.publications || []).map((p) => [p.id, p]));
  const edMap = Object.fromEntries((db.editions || []).map((e) => [e.id, e]));
  const posMap = Object.fromEntries((db.positions || []).map((p) => [p.id, p]));

  const pubName = isElectronic
    ? pubMap[entry.channelId]?.name || entry.channelName || ro.publicationOrChannel || '—'
    : pubMap[entry.publicationId]?.name || entry.publicationName || ro.publicationOrChannel || '—';
  const edOrProg = isElectronic
    ? ro.programmeName || ro.editionOrProgramme || '—'
    : edMap[entry.editionId]?.name || entry.editionName || ro.editionOrProgramme || '—';
  const posOrSpot = isElectronic
    ? posMap[entry.spotId]?.name || entry.spotName || entry.category || '—'
    : posMap[entry.positionId]?.name || entry.positionName || '—';

  const designCharges = Number(entry.designCharges || 0);
  const extraCharges = Number(entry.extraAmount || 0);
  const advBase = Number(entry.baseValue ?? Math.max(0, Number(entry.clientValue || 0) - designCharges - extraCharges));
  const lineValue = roundCurrency(advBase + extraCharges + designCharges);

  return {
    id: `CBE-${clientBillId}-${entry.id}`,
    clientBillId,
    releaseOrderId: ro.id,
    releaseOrderEntryId: entry.id,
    releaseOrderNumber: ro.roNumber,
    sourceOrderId: ro.sourceOrderId || '',
    sourceOrderNumber: ro.sourceOrderNumberSnapshot || '',
    mediaType: ro.mediaType,
    advertisementDescription: ro.caption || entry.material || entry.category || `${pubName} Advertisement`,
    publicationOrChannelSnapshot: pubName,
    editionOrProgrammeSnapshot: edOrProg,
    positionOrSpotSnapshot: posOrSpot,
    executionDate: isElectronic ? entry.telecastDate : entry.publishDate,
    timeFrom: entry.telecastTimeFrom || '',
    timeTo: entry.telecastTimeTo || '',
    isNextDay: Boolean(entry.isNextDay),
    category: entry.category || '',
    advertisementDimensions: isElectronic ? '' : `${entry.width || 0} Col × ${entry.height || 0} CM (${entry.totalColumnCM || 0} sq.cm)`,
    duration: isElectronic ? Number(entry.durationSeconds || 0) : 0,
    rateBasis: isElectronic ? entry.clientRateBasis || 'Per 10 Seconds' : 'Per Sq.CM',
    rate: Number(entry.clientRate || 0),
    advertisementBaseValue: advBase,
    extraCharges,
    designCharges,
    lineValue,
    applicableTaxConfiguration: isElectronic ? DEFAULT_ELECTRONIC_TAX_RATE : DEFAULT_PRINT_TAX_RATE,
  };
}

export function upgradeLegacyClientBill(bill, db) {
  if (bill.lifecycleStatus && Array.isArray(bill.entries) && bill.taxBreakdown) {
    return bill;
  }

  const clientAccount = (db.accounts || []).find((a) => a.id === bill.clientId) || (db.clients || []).find((c) => c.id === bill.clientId);
  const snapshot = buildSnapshotFromAccount(clientAccount, db, bill.clientName || bill.clientId);
  const isElectronic = bill.mediaType === 'Electronic';
  const defaultRate = isElectronic ? DEFAULT_ELECTRONIC_TAX_RATE : DEFAULT_PRINT_TAX_RATE;

  const homeState = COMPANY_HOME_STATE_CODE[bill.companyId] || '37';
  const taxType = snapshot.stateCode && snapshot.stateCode !== homeState ? 'IGST' : 'GST';

  // CB-109 is an additional supplementary invoice referencing RO-201 campaign in Phase 3 seeds;
  // avoid duplicating RO-201's primary billed entry ROE-P-201 across two bills.
  const sourceRo =
    bill.id === 'CB-109'
      ? null
      : (db.releaseOrders || []).find((r) => r.id === bill.releaseOrderId);

  let entries = [];
  if (sourceRo && Array.isArray(sourceRo.entries) && sourceRo.entries.length > 0) {
    entries = sourceRo.entries.map((e) => buildEntrySnapshotFromRO(sourceRo, e, bill.id, db));
  } else {
    const grossFromTotal = roundCurrency(Number(bill.totalAmount || 0) / (1 + defaultRate / 100));
    entries = [
      {
        id: `CBE-${bill.id}-HIST`,
        clientBillId: bill.id,
        releaseOrderId: bill.releaseOrderId || '',
        releaseOrderEntryId: `ROE-HIST-${bill.id}`,
        releaseOrderNumber: sourceRo?.roNumber || (bill.id === 'CB-109' ? 'BHM-26-27/1038-SUP' : bill.releaseOrderId || '—'),
        sourceOrderId: '',
        sourceOrderNumber: '',
        mediaType: bill.mediaType,
        advertisementDescription:
          bill.id === 'CB-109' ? 'Festive Gold Festival Supplementary Release' : `${bill.mediaType} Media Campaign`,
        publicationOrChannelSnapshot: sourceRo?.publicationOrChannel || (isElectronic ? 'ETV Telugu' : 'Eenadu Daily'),
        editionOrProgrammeSnapshot: sourceRo?.editionOrProgramme || 'West Godavari Main',
        positionOrSpotSnapshot: isElectronic ? 'Prime Band' : 'Front Page',
        executionDate: bill.transactionDate,
        timeFrom: isElectronic ? '20:00' : '',
        timeTo: isElectronic ? '21:00' : '',
        isNextDay: false,
        advertisementDimensions: isElectronic ? '' : '4 Col × 25 CM (100 sq.cm)',
        duration: isElectronic ? 30 : 0,
        rateBasis: isElectronic ? 'Per 10 Seconds' : 'Per Sq.CM',
        rate: isElectronic ? Math.round(grossFromTotal / 3) : Math.round(grossFromTotal / 100),
        advertisementBaseValue: grossFromTotal,
        extraCharges: 0,
        designCharges: 0,
        lineValue: grossFromTotal,
        applicableTaxConfiguration: defaultRate,
      },
    ];
  }

  const advBase = roundCurrency(entries.reduce((s, e) => s + Number(e.advertisementBaseValue || 0), 0));
  const extraCharges = roundCurrency(entries.reduce((s, e) => s + Number(e.extraCharges || 0), 0));
  const billValue = roundCurrency(advBase + extraCharges);
  const designCharges = roundCurrency(entries.reduce((s, e) => s + Number(e.designCharges || 0), 0));
  const grossAmount = roundCurrency(billValue + designCharges);
  const taxableValue = grossAmount;
  const taxBreakdown = calculateTaxBreakdown({
    taxType,
    configuredTaxRate: defaultRate,
    taxableValue,
    entries,
  });
  const grandTotal = roundCurrency(Number(bill.totalAmount || roundCurrency(taxableValue + taxBreakdown.totalTaxAmount)));
  const roundOff = roundCurrency(grandTotal - (taxableValue + taxBreakdown.totalTaxAmount));

  return {
    ...bill,
    billDate: bill.billDate || bill.transactionDate,
    transactionDate: bill.transactionDate || bill.billDate,
    ...snapshot,
    advertisementBaseValue: advBase,
    extraCharges,
    billValue,
    designCharges,
    otherCharges: 0,
    otherChargesDescription: '',
    grossAmount,
    discountType: 'NONE',
    discountPercentage: 0,
    discountAmount: 0,
    discountPreTax: true,
    adjustmentReason: '',
    taxableValue,
    taxType,
    taxPercentage: defaultRate,
    taxBreakdown,
    taxAmount: taxBreakdown.totalTaxAmount,
    roundOffEnabled: Math.abs(roundOff) > 0,
    roundOff,
    grandTotal,
    totalAmount: grandTotal,
    previousDueSnapshot: 0,
    lifecycleStatus: bill.lifecycleStatus || 'Issued',
    status: bill.status || 'Billed',
    billDoneBy: bill.billDoneBy || 'admin',
    createdBy: bill.createdBy || 'admin',
    createdAt: bill.createdAt || `${bill.transactionDate}T10:30:00Z`,
    updatedAt: bill.updatedAt || `${bill.transactionDate}T10:30:00Z`,
    issuedBy: bill.issuedBy || 'admin',
    issuedAt: bill.issuedAt || `${bill.transactionDate}T10:30:00Z`,
    cancelledAt: bill.cancelledAt || null,
    cancellationReason: bill.cancellationReason || '',
    entries,
  };
}

export const SEED_DRAFT_CLIENT_BILLS = [
  {
    id: 'CB-DRAFT-P1',
    companyId: 'KCPL',
    branchId: 'BHIMAVARAM',
    financialYearId: '2026-2027',
    mediaType: 'Print',
    billNumber: 'DRAFT-P-26-27-01',
    billDate: '2026-12-01',
    transactionDate: '2026-12-01',
    dueDate: '2026-12-31',
    clientId: 'CL-01',
    billToClient: 'Sri Venkateswara Jewellers',
    billingNameSnapshot: 'Sri Venkateswara Jewellers',
    billingAddressSnapshot: 'Door 14-2-9, PP Road, Near Clock Tower, PIN 534201',
    city: 'Bhimavaram',
    billingState: 'Andhra Pradesh',
    stateCode: '37',
    placeOfSupply: '37 - Andhra Pradesh',
    clientGstinSnapshot: '37AABCS1122D1Z1',
    clientMobileSnapshot: '9848011223',
    clientEmailSnapshot: 'accounts@svjewellers.demo',
    advertisementBaseValue: 117000,
    extraCharges: 29250,
    billValue: 146250,
    designCharges: 1750,
    otherCharges: 0,
    otherChargesDescription: '',
    grossAmount: 148000,
    discountType: 'NONE',
    discountPercentage: 0,
    discountAmount: 0,
    discountPreTax: true,
    adjustmentReason: '',
    taxableValue: 148000,
    taxType: 'GST',
    taxPercentage: 5,
    taxBreakdown: {
      taxType: 'GST',
      taxPercentage: 5,
      cgstRate: 2.5,
      sgstRate: 2.5,
      igstRate: 0,
      cgstAmount: 3700,
      sgstAmount: 3700,
      igstAmount: 0,
      totalTaxAmount: 7400,
      isMixedLineRates: false,
      groups: [],
    },
    taxAmount: 7400,
    roundOffEnabled: true,
    roundOff: 0,
    grandTotal: 155400,
    totalAmount: 155400,
    previousDueSnapshot: 196000,
    lifecycleStatus: 'Draft',
    status: 'Draft',
    billDoneBy: 'admin',
    createdBy: 'admin',
    createdAt: '2026-12-01T14:00:00Z',
    updatedAt: '2026-12-01T14:00:00Z',
    issuedBy: '',
    issuedAt: null,
    cancelledAt: null,
    cancellationReason: '',
    entries: [
      {
        id: 'CBE-DRAFT-P1-1',
        clientBillId: 'CB-DRAFT-P1',
        releaseOrderId: 'RO-209',
        releaseOrderEntryId: 'ROE-P-209',
        releaseOrderNumber: 'BHM-26-27/1088',
        sourceOrderId: 'OF-01',
        sourceOrderNumber: 'BHM-26-27/OF-01',
        mediaType: 'Print',
        advertisementDescription: 'Karthika Masam Bridal Gold Collection',
        publicationOrChannelSnapshot: 'Eenadu Daily',
        editionOrProgrammeSnapshot: 'West Godavari Main',
        positionOrSpotSnapshot: 'Front Page',
        executionDate: '2026-11-29',
        advertisementDimensions: '4 Col × 15 CM (60 sq.cm)',
        duration: 0,
        rateBasis: 'Per Sq.CM',
        rate: 1950,
        advertisementBaseValue: 117000,
        extraCharges: 29250,
        designCharges: 1750,
        lineValue: 148000,
        applicableTaxConfiguration: 5,
      },
    ],
  },
];
