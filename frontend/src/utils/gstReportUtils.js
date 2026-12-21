/**
 * GST Register Calculation & Classification Utilities (Phase 11).
 * Strictly reads stored invoice snapshots (taxable values, saved GST rates & tax breakdowns).
 * Separates Print Media vs Electronic Media without recalculating historical GST or claiming GSTR filing.
 */

import { fromPaise, toPaise } from './clientBillCalculationUtils.js';

export function buildGstRegisterDataset({
  clientBills = [],
  creditAdjustments = [],
  accounts = [],
  states = [],
  mediaType = 'Print',
  companyId = '',
  financialYearId = '',
  branchId = 'ALL',
  stateId = 'ALL',
  clientId = '',
  gstinQuery = '',
  documentType = 'ALL',
  registrationType = 'ALL',
  invoiceStatus = 'Issued',
  fromDate = '',
  toDate = '',
}) {
  const accMap = Object.fromEntries((accounts || []).map((a) => [a.id, a]));
  const stateMap = Object.fromEntries((states || []).map((s) => [s.id, s]));
  const gQuery = String(gstinQuery || '').trim().toUpperCase();

  const rows = [];

  for (const bill of clientBills || []) {
    if (companyId && bill.companyId !== companyId) continue;
    if (financialYearId && bill.financialYearId !== financialYearId) continue;
    if (branchId && branchId !== 'ALL' && bill.branchId !== branchId) continue;
    if (clientId && bill.clientId !== clientId) continue;

    const billDate = String(bill.billDate || bill.transactionDate || '').slice(0, 10);
    if (fromDate && billDate < fromDate) continue;
    if (toDate && billDate > toDate) continue;

    const lifecycle = bill.lifecycleStatus || 'Issued';
    if (invoiceStatus !== 'ALL' && lifecycle !== invoiceStatus) continue;
    if (bill.isDummy) continue;

    // Separate Print vs Electronic strictly; flag mixed-media invoices for line-level separation
    const entryMediaSet = new Set(
      (bill.entries || []).map((e) => e.mediaType).filter(Boolean)
    );
    const hasMixedMedia = entryMediaSet.size > 1;
    const matchesMedia =
      bill.mediaType === mediaType || (hasMixedMedia && entryMediaSet.has(mediaType));

    if (!matchesMedia) continue;

    const acc = accMap[bill.clientId] || {};
    const gstin = String(bill.clientGstinSnapshot || acc.gstin || '').trim();
    const resolvedStateName = bill.billingState || stateMap[acc.stateId]?.name || '';
    const resolvedStateCode = bill.stateCode || stateMap[acc.stateId]?.gstStateCode || '';
    const placeOfSupply =
      bill.placeOfSupply ||
      (resolvedStateCode && resolvedStateName
        ? `${resolvedStateCode} - ${resolvedStateName}`
        : resolvedStateName || 'Missing Place of Supply');

    if (stateId && stateId !== 'ALL') {
      const targetState = stateMap[stateId];
      if (
        acc.stateId !== stateId &&
        (!targetState || !resolvedStateName.toLowerCase().includes(targetState.name.toLowerCase()))
      ) {
        continue;
      }
    }

    if (gQuery && !gstin.toUpperCase().includes(gQuery)) continue;

    const regType = gstin ? 'Registered (B2B)' : 'Unregistered / Missing GSTIN';
    if (registrationType === 'REGISTERED' && !gstin) continue;
    if (registrationType === 'UNREGISTERED' && gstin) continue;
    if (documentType !== 'ALL' && documentType !== 'Tax Invoice') continue;

    // If mixed media, sum stored line-level entries belonging strictly to `mediaType` without duplicating full bill
    let taxablePaise = 0;
    let cgstPaise = 0;
    let sgstPaise = 0;
    let igstPaise = 0;
    let cessPaise = 0;
    let totalPaise = 0;
    let gstRateLabel = '0%';
    let refSnap = '';
    let hsnSac = acc.hsnSac || (mediaType === 'Electronic' ? '998366' : '998361');

    if (hasMixedMedia && Array.isArray(bill.entries)) {
      const filteredEntries = bill.entries.filter((e) => e.mediaType === mediaType);
      const rates = new Set();
      filteredEntries.forEach((e) => {
        const lineTaxable = toPaise(e.taxableAmount ?? e.netAmount ?? e.clientValue ?? 0);
        const lineCgst = toPaise(e.cgstAmount || 0);
        const lineSgst = toPaise(e.sgstAmount || 0);
        const lineIgst = toPaise(e.igstAmount || 0);
        const lineCess = toPaise(e.cessAmount || 0);
        taxablePaise += lineTaxable;
        cgstPaise += lineCgst;
        sgstPaise += lineSgst;
        igstPaise += lineIgst;
        cessPaise += lineCess;
        totalPaise += lineTaxable + lineCgst + lineSgst + lineIgst + lineCess;
        if (e.taxRate !== undefined) rates.add(`${e.taxRate}%`);
        if (e.publicationOrChannelSnapshot && !refSnap) refSnap = e.publicationOrChannelSnapshot;
        if (e.hsnSac) hsnSac = e.hsnSac;
      });
      gstRateLabel = rates.size > 0 ? Array.from(rates).join(', ') : `${bill.taxBreakdown?.taxRate || 0}%`;
    } else {
      const tb = bill.taxBreakdown || {};
      taxablePaise = toPaise(tb.taxableAmount ?? bill.taxableAmount ?? bill.totalAmount ?? 0);
      cgstPaise = toPaise(tb.cgstAmount || 0);
      sgstPaise = toPaise(tb.sgstAmount || 0);
      igstPaise = toPaise(tb.igstAmount || 0);
      cessPaise = toPaise(tb.cessAmount || 0);
      totalPaise = toPaise(bill.totalAmount ?? bill.grandTotal ?? 0);
      gstRateLabel =
        tb.taxType === 'Exempt'
          ? 'Exempt (0%)'
          : tb.rateSummary || `${tb.taxRate ?? (mediaType === 'Electronic' ? 18 : 5)}%`;
      refSnap =
        (bill.entries || [])
          .map((e) => e.publicationOrChannelSnapshot)
          .filter(Boolean)
          .slice(0, 2)
          .join(', ') || '—';
    }

    const totalGstPaise = cgstPaise + sgstPaise + igstPaise + cessPaise;

    rows.push({
      id: bill.id,
      billNumber: bill.billNumber,
      billDate,
      documentType: 'Tax Invoice',
      clientId: bill.clientId,
      clientName: bill.clientName || bill.billingNameSnapshot || acc.name || bill.clientId,
      gstin: gstin || 'Missing GSTIN',
      registrationType: regType,
      placeOfSupply,
      branchId: bill.branchId,
      mediaReference: refSnap,
      hsnSac: hsnSac || '—',
      taxableValue: fromPaise(taxablePaise),
      gstRate: gstRateLabel,
      cgstAmount: fromPaise(cgstPaise),
      sgstAmount: fromPaise(sgstPaise),
      igstAmount: fromPaise(igstPaise),
      cessAmount: fromPaise(cessPaise),
      totalGst: fromPaise(totalGstPaise),
      invoiceTotal: fromPaise(totalPaise),
      status: lifecycle,
      hasMixedMedia,
      missingGstin: !gstin,
      missingPos: !bill.placeOfSupply && !resolvedStateName,
      includedInTotals: lifecycle === 'Issued',
    });
  }

  // Include posted Credit Notes matched to scoped Print/Electronic bills when requested
  if (documentType === 'ALL' || documentType === 'Credit Note') {
    const billMap = Object.fromEntries((clientBills || []).map((b) => [b.id, b]));
    for (const cn of creditAdjustments || []) {
      if (cn.status !== 'Posted') continue;
      if (companyId && cn.companyId !== companyId) continue;
      const orig = billMap[cn.clientBillId];
      if (!orig || orig.mediaType !== mediaType) continue;
      if (branchId && branchId !== 'ALL' && orig.branchId !== branchId) continue;
      const cnDate = String(cn.effectiveDate || '').slice(0, 10);
      if (fromDate && cnDate < fromDate) continue;
      if (toDate && cnDate > toDate) continue;

      const amtPaise = toPaise(cn.amount || 0);
      rows.push({
        id: cn.id,
        billNumber: cn.referenceNumber || cn.id,
        billDate: cnDate,
        documentType: 'Credit Note',
        clientId: orig.clientId,
        clientName: orig.clientName || orig.billingNameSnapshot || orig.clientId,
        gstin: orig.clientGstinSnapshot || 'Missing GSTIN',
        registrationType: orig.clientGstinSnapshot ? 'Registered (B2B)' : 'Unregistered',
        placeOfSupply: orig.placeOfSupply || '—',
        branchId: orig.branchId,
        mediaReference: `Ref: ${orig.billNumber}`,
        hsnSac: mediaType === 'Electronic' ? '998366' : '998361',
        taxableValue: -fromPaise(amtPaise),
        gstRate: 'Adjustment',
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        cessAmount: 0,
        totalGst: 0,
        invoiceTotal: -fromPaise(amtPaise),
        status: 'Posted',
        hasMixedMedia: false,
        includedInTotals: true,
      });
    }
  }

  // Calculate finalized tax totals strictly from Issued invoices & Posted Credit Notes
  let taxableP = 0;
  let cgstP = 0;
  let sgstP = 0;
  let igstP = 0;
  let cessP = 0;
  let totalGstP = 0;
  let invoiceTotalP = 0;
  let includedCount = 0;

  for (const r of rows) {
    if (!r.includedInTotals) continue;
    includedCount += 1;
    taxableP += toPaise(r.taxableValue);
    cgstP += toPaise(r.cgstAmount);
    sgstP += toPaise(r.sgstAmount);
    igstP += toPaise(r.igstAmount);
    cessP += toPaise(r.cessAmount);
    totalGstP += toPaise(r.totalGst);
    invoiceTotalP += toPaise(r.invoiceTotal);
  }

  rows.sort((a, b) => String(a.billDate).localeCompare(String(b.billDate)));

  return {
    rows,
    summary: {
      totalDocuments: includedCount,
      allRowsCount: rows.length,
      taxableValue: fromPaise(taxableP),
      cgstAmount: fromPaise(cgstP),
      sgstAmount: fromPaise(sgstP),
      igstAmount: fromPaise(igstP),
      cessAmount: fromPaise(cessP),
      totalGst: fromPaise(totalGstP),
      invoiceTotal: fromPaise(invoiceTotalP),
    },
  };
}
