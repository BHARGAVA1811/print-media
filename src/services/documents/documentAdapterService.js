/**
 * Centralized Document Data Adapter Layer (Phase 12).
 * Fetches real records from existing services, validates company & role permissions,
 * preserves saved historical snapshots & financial values without recalculating,
 * and returns a unified canonical document model for View, Print, PDF & Export.
 */

import { mockDataService } from '../mockDataService';
import { orderService } from '../orderService';
import { releaseOrderService } from '../releaseOrderService';
import { clientBillService } from '../clientBillService';
import { supplierBillService } from '../supplierBillService';
import { recoveryService } from '../recoveryService';
import { voucherService } from '../voucherService';
import { payrollService } from '../payrollService';
import { payslipService } from '../payslipService';
import { attendanceReportService } from '../attendanceReportService';
import { leaveBalanceService } from '../leaveBalanceService';
import { bankBookService } from '../bankBookService';
import { cashBookService } from '../cashBookService';
import { financialReportService } from '../financialReportService';
import { ledgerService } from '../ledgerService';
import { gstRegisterService } from '../gstRegisterService';
import { invoiceDocumentService } from '../invoiceDocumentService';
import { supplierBillDocumentService } from '../supplierBillDocumentService';
import { buildCanonicalStatementModel } from '../recoveryDocumentService';
import { documentSettingsService } from './documentSettingsService';
import { branchService } from '../branchService';
import { formatAmountInWords } from '../../utils/documents/amountInWords';
import { cleanDocText, formatDocDate, joinNonEmpty, maskAccountNumber } from '../../utils/documents/documentFormattingUtils';
import { formatTime12Hour } from '../../utils/orderCalculationUtils';
import { toPaise, fromPaise } from '../../utils/clientBillCalculationUtils';
import { getAccountingTodayISO, getFYDateBounds } from '../../utils/accountingDateUtils';
import { getPayrollTodayISO } from '../../utils/payrollDateUtils';

function resolveCompanySnapshot(companyId, settings, historical = {}) {
  const companies = mockDataService.getCompanies();
  const masterComp = companies.find((c) => c.id === companyId) || companies[0] || {};
  const b = settings?.branding || {};
  return {
    id: companyId || masterComp.id,
    initials: masterComp.initials || 'PM',
    name: cleanDocText(historical.companyName || b.displayName || masterComp.name, 'Agency Entity'),
    tradingName: cleanDocText(historical.tradingName || b.tradingName || masterComp.shortName),
    address: cleanDocText(historical.companyAddress || b.registeredAddress || masterComp.address || masterComp.location),
    phone: cleanDocText(historical.companyPhone || b.phone || masterComp.mobile || masterComp.phone),
    email: cleanDocText(historical.companyEmail || b.email || masterComp.email),
    website: cleanDocText(b.website || masterComp.website),
    gstin: cleanDocText(historical.companyGstin || b.gstin || masterComp.gstin),
    pan: cleanDocText(historical.companyPan || b.pan || masterComp.pan),
    logoDataUrl: b.logoDataUrl || masterComp.logoDataUrl || '',
    bankDetails: b.bankDetails || null,
  };
}

function splitTermsLines(raw) {
  return String(raw || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const documentAdapterService = {
  async normalizeDocument({
    documentType,
    documentId = '',
    companyId = 'KCPL',
    branchId = 'ALL',
    financialYearId = '2026-2027',
    query = {},
    rawRecord = null,
    reportData = null,
  }) {
    const perms = documentSettingsService.getDocumentPermissions();
    if (!perms.canViewDocuments) {
      throw new Error('Unauthorized: Sign in required to view documents.');
    }

    const db = mockDataService.getDatabase();
    const settings = documentSettingsService.getDocumentSettingsSync(companyId);
    const clientMap = mockDataService.getClientMap();
    const supplierMap = mockDataService.getSupplierMap();
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const compSnap = resolveCompanySnapshot(companyId, settings);
    const branchDisplay = (id) =>
      !id || id === 'ALL' ? 'All Branches' : branchService.resolveBranchLabel(id, companyId);
    const withBranchSnap = (id) => {
      const br = id && id !== 'ALL' ? branchService.resolveBranchByKey(id, companyId) : null;
      if (!br) return compSnap;
      const brAddr = [br.addressLine1, br.addressLine2, br.location].filter(Boolean).join(', ');
      return {
        ...compSnap,
        address: brAddr || compSnap.address,
        gstin:
          br.gstRegistrationStatus === 'Separate Registration' && br.gstin
            ? br.gstin
            : br.gstin || compSnap.gstin,
      };
    };

    // 1. PRINT / ELECTRONIC ORDER FORMS
    if (documentType === 'print-order' || documentType === 'electronic-order') {
      const order = rawRecord || (await orderService.getOrderById(documentId, companyId));
      if (!order) throw new Error('Order Form not found for the active company.');
      const isElectronic = order.mediaType === 'Electronic' || documentType === 'electronic-order';
      const showCommercials = query.audience === 'internal' && perms.canViewInternalCommercials;
      const cli = clientMap[order.clientId] || {};
      const sup = supplierMap[order.supplierAccountId] || {};
      const exec = empMap[order.executiveId] || {};

      const rows = (order.entries || []).map((e, idx) =>
        isElectronic
          ? {
              sno: idx + 1,
              channel: cleanDocText(e.channelName || order.channelName || sup.name, '—'),
              programme: cleanDocText(e.programmeName, '—'),
              dateRange: `${formatDocDate(e.telecastDate)}${e.telecastEndDate ? ` – ${formatDocDate(e.telecastEndDate)}` : ''}`,
              slot: e.timeFrom && e.timeTo ? `${formatTime12Hour(e.timeFrom)} – ${formatTime12Hour(e.timeTo)}` : '—',
              duration: `${e.duration || 0}s × ${e.spots || 1} spots`,
              rate: showCommercials ? Number(e.clientRate || 0) : '',
              amount: showCommercials ? Number(e.clientValue || 0) : '',
            }
          : {
              sno: idx + 1,
              publication: cleanDocText(e.publicationName || order.publicationName, '—'),
              edition: cleanDocText(e.editionName, '—'),
              publishDate: formatDocDate(e.publishDate),
              position: cleanDocText(e.positionName, '—'),
              size: `${e.width || 0} × ${e.height || 0} (${e.totalColumnCM || 0} Col CM)`,
              rate: showCommercials ? Number(e.clientRate || 0) : '',
              amount: showCommercials ? Number(e.clientValue || 0) : '',
            }
      );

      const columns = isElectronic
        ? [
            { key: 'sno', label: '#' },
            { key: 'channel', label: 'Channel / Station' },
            { key: 'programme', label: 'Programme' },
            { key: 'dateRange', label: 'Telecast Date / Period' },
            { key: 'slot', label: 'Time Slot' },
            { key: 'duration', label: 'Duration & Spots' },
            ...(showCommercials
              ? [
                  { key: 'rate', label: 'Rate', align: 'right', isCurrency: true },
                  { key: 'amount', label: 'Client Value', align: 'right', isCurrency: true },
                ]
              : []),
          ]
        : [
            { key: 'sno', label: '#' },
            { key: 'publication', label: 'Publication' },
            { key: 'edition', label: 'Edition' },
            { key: 'publishDate', label: 'Publish Date' },
            { key: 'position', label: 'Position / Ad Type' },
            { key: 'size', label: 'Size (W×H)' },
            ...(showCommercials
              ? [
                  { key: 'rate', label: 'Rate', align: 'right', isCurrency: true },
                  { key: 'amount', label: 'Client Value', align: 'right', isCurrency: true },
                ]
              : []),
          ];

      const totalClientVal = rows.reduce((s, r) => s + Number(r.amount || 0), 0);

      return {
        documentType,
        companyId,
        templateCategory: 'orderForm',
        title: isElectronic ? 'ELECTRONIC MEDIA ORDER FORM' : 'PRINT MEDIA ORDER FORM',
        subtitle: showCommercials ? 'Internal Order Copy (Commercials Visible)' : 'Client Campaign Confirmation Copy',
        documentNumber: order.orderNumber || order.id,
        documentDate: order.orderDate,
        status: order.status || 'Draft',
        watermarkText: order.status === 'Draft' ? 'DRAFT ORDER FORM' : order.status === 'Cancelled' ? 'CANCELLED ORDER' : '',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'portrait',
        companySnapshot: withBranchSnap(order.branchId),
        branchLabel: branchDisplay(order.branchId),
        metadata: [
          { label: 'Order Number', value: order.orderNumber },
          { label: 'Order Date', value: formatDocDate(order.orderDate) },
          { label: 'Media Type', value: isElectronic ? 'Electronic Media' : 'Print Media' },
          { label: 'Executive', value: cleanDocText(exec.name || order.executiveName) },
          { label: 'Campaign / Subject', value: cleanDocText(order.caption || order.campaignName || order.adSubject) },
          { label: isElectronic ? 'Media Company' : 'Publisher', value: cleanDocText(sup.name) },
        ],
        partyDetails: {
          heading: 'Client Details',
          name: cleanDocText(cli.name || order.clientName),
          addressLines: [joinNonEmpty([cli.address1, cli.address2, cli.cityName, cli.stateName])],
          gstin: cleanDocText(cli.gstin),
          mobile: cleanDocText(cli.mobile || cli.phone),
          email: cleanDocText(cli.email),
        },
        table: { columns, rows, totalsRow: null, emptyMessage: 'No advertisement schedule rows.' },
        financialSummary: showCommercials
          ? [{ label: 'Total Order Commercial Value', value: totalClientVal, highlight: true }]
          : [],
        amountInWords: showCommercials ? formatAmountInWords(totalClientVal) : '',
        narration: cleanDocText(order.remarks || order.instructions),
        notesAndTerms: splitTermsLines(settings.terms?.releaseOrderTerms),
        bankDetails: null,
        signatures: {
          preparedBy: cleanDocText(order.createdBy || exec.name),
          authorizedSignatoryLabel: 'Authorized Signatory',
          showSignatureImage: order.status !== 'Draft' && order.status !== 'Cancelled',
        },
        exportPayload: {
          sheetName: 'Order Schedule',
          headers: columns.map((c) => c.label),
          rows: rows.map((r) => columns.map((c) => r[c.key])),
          numericColumns: showCommercials ? [columns.length - 2, columns.length - 1] : [],
        },
        sourceRecord: order,
      };
    }

    // 2. PRINT / ELECTRONIC RELEASE ORDERS
    if (documentType === 'print-ro' || documentType === 'electronic-ro') {
      const ro = rawRecord || (await releaseOrderService.getReleaseOrderById(documentId, companyId));
      if (!ro) throw new Error('Release Order not found.');
      const isElectronic = ro.mediaType === 'Electronic' || documentType === 'electronic-ro';
      const showInternal = query.audience === 'internal' && perms.canViewInternalCommercials;
      const cli = clientMap[ro.clientId] || {};
      const sup = supplierMap[ro.supplierAccountId] || {};

      const columns = isElectronic
        ? [
            { key: 'sno', label: '#' },
            { key: 'channel', label: 'Channel' },
            { key: 'programme', label: 'Programme' },
            { key: 'dates', label: 'Telecast Date' },
            { key: 'slot', label: 'Time Slot' },
            { key: 'duration', label: 'Dur / Spots' },
            { key: 'pubRate', label: 'Media Co. Rate', align: 'right', isCurrency: true },
            { key: 'pubVal', label: 'Media Payable', align: 'right', isCurrency: true },
            ...(showInternal ? [{ key: 'clientVal', label: 'Client Value', align: 'right', isCurrency: true }] : []),
          ]
        : [
            { key: 'sno', label: '#' },
            { key: 'publication', label: 'Publication & Edition' },
            { key: 'publishDate', label: 'Release Date' },
            { key: 'position', label: 'Category / Position' },
            { key: 'pubSize', label: 'Pub. Size' },
            { key: 'pubRate', label: 'Pub. Rate', align: 'right', isCurrency: true },
            { key: 'pubVal', label: 'Pub. Amount', align: 'right', isCurrency: true },
            ...(showInternal ? [{ key: 'clientVal', label: 'Client Value', align: 'right', isCurrency: true }] : []),
          ];

      const rows = (ro.entries || []).map((e, idx) =>
        isElectronic
          ? {
              sno: idx + 1,
              channel: cleanDocText(e.channelName || ro.channelName, '—'),
              programme: cleanDocText(e.programmeName, '—'),
              dates: formatDocDate(e.telecastDate),
              slot: e.timeFrom && e.timeTo ? `${formatTime12Hour(e.timeFrom)} – ${formatTime12Hour(e.timeTo)}` : '—',
              duration: `${e.duration || 0}s × ${e.spots || 1}`,
              pubRate: Number(e.mediaCompanyRate || 0),
              pubVal: Number(e.mediaCompanyValue || 0),
              clientVal: showInternal ? Number(e.clientValue || 0) : 0,
            }
          : {
              sno: idx + 1,
              publication: `${cleanDocText(e.publicationName || ro.publicationName)} (${cleanDocText(e.editionName)})`,
              publishDate: formatDocDate(e.publishDate),
              position: `${cleanDocText(e.positionName)}${e.colourType ? ` • ${e.colourType}` : ''}`,
              pubSize: `${e.publisherWidth ?? e.width ?? 0} × ${e.publisherHeight ?? e.height ?? 0} (${e.publisherColumnCM ?? e.totalColumnCM ?? 0} CM)`,
              pubRate: Number(e.publisherRate || 0),
              pubVal: Number(e.publisherValue || 0),
              clientVal: showInternal ? Number(e.clientValue || 0) : 0,
            }
      );

      const pubTotal = rows.reduce((s, r) => s + Number(r.pubVal || 0), 0);
      const cliTotal = rows.reduce((s, r) => s + Number(r.clientVal || 0), 0);

      return {
        documentType,
        companyId,
        templateCategory: 'releaseOrder',
        title: isElectronic ? 'ELECTRONIC MEDIA RELEASE ORDER' : 'PRINT MEDIA RELEASE ORDER',
        subtitle: showInternal ? 'Internal Agency Copy (Client Rates Visible)' : 'Publisher / Media Company Copy (Client Rates Confidential)',
        documentNumber: ro.roNumber,
        documentDate: ro.roDate,
        status: ro.lifecycleStatus || ro.status || 'Issued',
        watermarkText:
          ro.lifecycleStatus === 'Draft'
            ? 'DRAFT RELEASE ORDER (NOT ISSUED)'
            : ro.lifecycleStatus === 'Cancelled'
              ? 'CANCELLED RELEASE ORDER'
              : '',
        recommendedPaperSize: 'A4',
        recommendedOrientation: isElectronic || showInternal ? 'landscape' : 'portrait',
        companySnapshot: withBranchSnap(ro.branchId),
        branchLabel: branchDisplay(ro.branchId),
        metadata: [
          { label: 'RO Number', value: ro.roNumber },
          { label: 'RO Date', value: formatDocDate(ro.roDate) },
          { label: 'Client', value: cleanDocText(cli.name || ro.clientName) },
          { label: 'Source Order Ref', value: cleanDocText(ro.sourceOrderNumber || ro.orderNumber) },
          { label: 'Caption / Subject', value: cleanDocText(ro.adSubject || ro.caption) },
          { label: 'Artwork / Material Ref', value: cleanDocText(ro.materialReference || ro.artworkReference) },
        ],
        partyDetails: {
          heading: isElectronic ? 'Media Company / Channel' : 'To Publisher',
          name: cleanDocText(sup.name || ro.supplierName),
          addressLines: [joinNonEmpty([sup.address1, sup.address2, sup.cityName, sup.stateName])],
          gstin: cleanDocText(sup.gstin),
          mobile: cleanDocText(sup.mobile || sup.phone),
          email: cleanDocText(sup.email),
        },
        table: { columns, rows, totalsRow: null, emptyMessage: 'No scheduled advertisement lines.' },
        financialSummary: [
          { label: isElectronic ? 'Total Media Payable' : 'Total Publisher Payable', value: pubTotal, highlight: !showInternal },
          ...(showInternal
            ? [
                { label: 'Client Billing Value', value: cliTotal },
                { label: 'Estimated Agency Margin', value: cliTotal - pubTotal, highlight: true },
              ]
            : []),
        ],
        amountInWords: formatAmountInWords(showInternal ? cliTotal : pubTotal),
        narration: cleanDocText(ro.specialInstructions || ro.remarks),
        notesAndTerms: splitTermsLines(settings.terms?.releaseOrderTerms),
        bankDetails: null,
        signatures: {
          preparedBy: cleanDocText(ro.createdBy),
          authorizedSignatoryLabel: 'Authorized Signatory',
          showSignatureImage: ro.lifecycleStatus === 'Issued',
        },
        sourceRecord: ro,
      };
    }

    // 3. CLIENT INVOICE (PRINT / ELECTRONIC) & CREDIT NOTE
    if (documentType === 'print-invoice' || documentType === 'electronic-invoice') {
      const bill = rawRecord || (await clientBillService.getClientBillById(documentId, companyId));
      if (!bill) throw new Error('Client Bill not found.');
      const model = invoiceDocumentService.buildCanonicalInvoiceModel(bill, compSnap);
      const isElectronic = model.mediaType === 'Electronic';

      const columns = model.columns.map((lbl, idx) => ({
        key: `c${idx}`,
        label: lbl,
        align: idx >= model.columns.length - 3 ? 'right' : 'left',
        isCurrency: idx >= model.columns.length - 3,
      }));
      const rows = model.rows.map((r) => {
        const obj = {};
        columns.forEach((c, idx) => {
          obj[c.key] = r.uiCells[idx];
        });
        if (isElectronic) {
          obj.c7 = Number(r.raw?.advertisementBaseValue ?? r.raw?.netAdvertisementAmount ?? 0);
          obj.c8 = Number(r.raw?.designCharges ?? 0);
          obj.c9 = Number(r.raw?.lineValue ?? r.raw?.lineTotal ?? 0);
        } else {
          obj.c6 = Number(r.raw?.advertisementBaseValue ?? r.raw?.netAdvertisementAmount ?? 0);
          obj.c7 = Number(r.raw?.extraCharges ?? 0) + Number(r.raw?.designCharges ?? 0);
          obj.c8 = Number(r.raw?.lineValue ?? r.raw?.lineTotal ?? 0);
        }
        return obj;
      });

      const f = model.financials;
      const financialSummary = [
        { label: 'Gross Amount', value: f.grossAmount },
        ...(f.discountAmount > 0 ? [{ label: 'Discount', value: -f.discountAmount, isDiscount: true }] : []),
        { label: 'Taxable Value', value: f.taxableAmount },
        ...(f.cgstAmount > 0 ? [{ label: 'CGST', value: f.cgstAmount }] : []),
        ...(f.sgstAmount > 0 ? [{ label: 'SGST', value: f.sgstAmount }] : []),
        ...(f.igstAmount > 0 ? [{ label: 'IGST', value: f.igstAmount }] : []),
        ...(f.roundOff !== 0 ? [{ label: 'Round Off', value: f.roundOff }] : []),
        { label: 'Grand Total', value: f.grandTotal, highlight: true },
        ...(f.amountPaid > 0 ? [{ label: 'Amount Paid', value: f.amountPaid }] : []),
        ...(f.outstandingAmount > 0 ? [{ label: 'Outstanding Balance', value: f.outstandingAmount, isBalance: true }] : []),
      ];

      return {
        documentType,
        companyId,
        templateCategory: 'invoice',
        title: model.documentTitle,
        subtitle: `${model.mediaType} Media Advertising`,
        documentNumber: model.billNumber,
        documentDate: bill.billDate,
        status: model.lifecycleStatus,
        watermarkText: model.watermarkText,
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'portrait',
        companySnapshot: {
          ...withBranchSnap(bill.branchId),
          gstin: model.companyInfo.gstin || compSnap.gstin,
        },
        branchLabel: branchDisplay(bill.branchId),
        metadata: [
          { label: 'Invoice Number', value: model.billNumber },
          { label: 'Bill Date', value: model.billDateLabel },
          { label: 'Due Date', value: model.dueDateLabel },
          { label: 'Financial Year', value: bill.financialYearId },
          { label: 'Branch', value: branchDisplay(bill.branchId) },
          { label: 'Place of Supply', value: cleanDocText(model.clientInfo.placeOfSupply) },
          { label: 'RO References', value: cleanDocText(bill.roNumbersSummary) },
        ],
        partyDetails: {
          heading: 'Billed To',
          name: model.clientInfo.billingName,
          addressLines: [
            model.clientInfo.address,
            joinNonEmpty([model.clientInfo.city, model.clientInfo.state]) +
              (model.clientInfo.stateCode ? ` (State Code: ${model.clientInfo.stateCode})` : ''),
          ].filter(Boolean),
          gstin: cleanDocText(model.clientInfo.gstin),
          mobile: cleanDocText(model.clientInfo.mobile),
          email: cleanDocText(model.clientInfo.email),
        },
        table: { columns, rows, totalsRow: null, emptyMessage: 'No billable items linked.' },
        financialSummary,
        amountInWords: formatAmountInWords(f.grandTotal),
        narration: cleanDocText(bill.remarks),
        notesAndTerms: splitTermsLines(settings.terms?.invoiceTerms),
        bankDetails: compSnap.bankDetails,
        signatures: {
          preparedBy: cleanDocText(bill.createdBy),
          authorizedSignatoryLabel: 'Authorized Signatory',
          showSignatureImage: model.lifecycleStatus === 'Issued',
        },
        sourceRecord: bill,
      };
    }

    if (documentType === 'credit-note' || documentType === 'debit-note') {
      const adj = (db.creditAdjustments || []).find(
        (c) => c.id === documentId && (!companyId || c.companyId === companyId)
      );
      if (!adj) {
        throw new Error(
          `No ${documentType === 'credit-note' ? 'Credit Note' : 'Debit Note'} adjustment record exists for ID "${documentId}".`
        );
      }
      const cli = clientMap[adj.clientId] || {};
      return {
        documentType,
        companyId,
        templateCategory: 'invoice',
        title: documentType === 'credit-note' ? 'CREDIT NOTE' : 'DEBIT NOTE',
        subtitle: `Adjustment Reference: ${adj.billNumber || adj.clientBillId}`,
        documentNumber: adj.adjustmentNumber || adj.id,
        documentDate: adj.adjustmentDate,
        status: adj.status || 'Posted',
        watermarkText: adj.status === 'Reversed' ? 'REVERSED NOTE' : '',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'portrait',
        companySnapshot: withBranchSnap(adj.branchId),
        branchLabel: branchDisplay(adj.branchId),
        metadata: [
          { label: 'Note Number', value: adj.adjustmentNumber || adj.id },
          { label: 'Adjustment Date', value: formatDocDate(adj.adjustmentDate) },
          { label: 'Original Invoice', value: cleanDocText(adj.billNumber || adj.clientBillId) },
        ],
        partyDetails: {
          heading: 'Client Details',
          name: cleanDocText(cli.name || adj.clientName),
          gstin: cleanDocText(cli.gstin),
          mobile: cleanDocText(cli.mobile),
        },
        table: {
          columns: [
            { key: 'desc', label: 'Adjustment Particulars' },
            { key: 'amt', label: 'Amount', align: 'right', isCurrency: true },
          ],
          rows: [{ desc: cleanDocText(adj.reason, 'Invoice credit adjustment'), amt: -Math.abs(Number(adj.amount || 0)) }],
        },
        financialSummary: [{ label: 'Adjustment Total', value: -Math.abs(Number(adj.amount || 0)), highlight: true }],
        amountInWords: formatAmountInWords(-Math.abs(Number(adj.amount || 0)), { isCreditNote: true }),
        narration: cleanDocText(adj.reason),
        notesAndTerms: splitTermsLines(settings.terms?.invoiceTerms),
        bankDetails: null,
        signatures: { preparedBy: cleanDocText(adj.createdBy), authorizedSignatoryLabel: 'Authorized Signatory', showSignatureImage: true },
        sourceRecord: adj,
      };
    }

    // 4. PUBLISHER BILL & CHANNEL BILL (INTERNAL RECORD)
    if (documentType === 'publisher-bill' || documentType === 'channel-bill') {
      const bill =
        rawRecord ||
        (await supplierBillService.getSupplierBillById(
          documentId,
          companyId,
          documentType === 'channel-bill' ? 'Electronic' : 'Print'
        ));
      if (!bill) throw new Error('Supplier Bill record not found.');
      const model = supplierBillDocumentService.buildCanonicalSupplierBillModel(bill, compSnap);
      const columns = model.columns.map((lbl, idx) => ({
        key: `c${idx}`,
        label: lbl,
        align: idx >= model.columns.length - 3 ? 'right' : 'left',
        isCurrency: idx >= model.columns.length - 3,
      }));
      const rows = model.rows.map((r) => {
        const obj = {};
        columns.forEach((c, idx) => {
          obj[c.key] = r.uiCells[idx];
        });
        obj[`c${columns.length - 3}`] = Number(r.raw?.expectedSupplierCost || 0);
        obj[`c${columns.length - 2}`] = Number(r.raw?.actualSupplierCost || 0);
        obj[`c${columns.length - 1}`] = Number(r.raw?.costVariance ?? Number(r.raw?.actualSupplierCost || 0) - Number(r.raw?.expectedSupplierCost || 0));
        return obj;
      });

      const f = model.financials;
      const extraChargesTotal =
        Number(f.boxAndPostage || 0) +
        Number(f.miscellaneousCharges || 0) +
        Number(f.otherCharges || 0);
      const paidAmount = Number(bill.paidAmount || 0);
      const outstandingPayable = Number(
        bill.outstandingPayable ?? Math.max(0, Number(f.netPayable || 0) - paidAmount)
      );
      const financialSummary = [
        { label: 'Gross Cost Amount', value: f.actualGrossAmount },
        ...(f.tradeDiscountAmount > 0 ? [{ label: 'Trade Discount', value: -f.tradeDiscountAmount, isDiscount: true }] : []),
        ...(f.additionalDiscountAmount > 0 ? [{ label: 'Additional Discount', value: -f.additionalDiscountAmount, isDiscount: true }] : []),
        ...(extraChargesTotal > 0 ? [{ label: 'Box / Misc / Other Charges', value: extraChargesTotal }] : []),
        { label: 'Taxable Value', value: f.taxableAmount },
        ...(f.taxLines || []).map((t) => ({ label: t.label, value: t.amount })),
        ...(f.legacyCessAmount > 0 ? [{ label: 'Education Cess', value: f.legacyCessAmount }] : []),
        ...(f.roundOff ? [{ label: 'Round Off', value: f.roundOff }] : []),
        { label: 'Net Payable', value: f.netPayable, highlight: true },
        ...(paidAmount > 0 ? [{ label: 'Paid to Supplier', value: paidAmount }] : []),
        ...(outstandingPayable > 0 && bill.lifecycleStatus !== 'Cancelled'
          ? [{ label: 'Remaining Payable', value: outstandingPayable, isBalance: true }]
          : []),
      ];

      return {
        documentType,
        companyId,
        templateCategory: 'supplierBill',
        title: documentType === 'channel-bill' ? 'CHANNEL BILL SUMMARY (INTERNAL)' : 'PUBLISHER BILL SUMMARY (INTERNAL)',
        subtitle: model.disclaimer,
        disclaimer: model.disclaimer,
        documentNumber: model.internalReferenceNumber,
        documentDate: bill.billDate,
        status: model.lifecycleStatus,
        watermarkText: model.watermarkText,
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: withBranchSnap(bill.branchId),
        branchLabel: branchDisplay(bill.branchId),
        metadata: [
          { label: 'Internal Ref #', value: model.internalReferenceNumber },
          { label: 'Vendor Invoice #', value: bill.supplierBillNumber },
          { label: 'Bill Date', value: model.billDateLabel },
          { label: 'Due Date', value: model.dueDateLabel },
          { label: 'Reconciliation', value: bill.reconciliationStatus || 'Matched' },
        ],
        partyDetails: {
          heading: documentType === 'channel-bill' ? 'Channel / Media Company' : 'Publisher Details',
          name: cleanDocText(model.supplierInfo.name),
          addressLines: [cleanDocText(model.supplierInfo.address)],
          gstin: cleanDocText(model.supplierInfo.gstin),
          mobile: cleanDocText(model.supplierInfo.mobile),
        },
        table: { columns, rows, totalsRow: null, emptyMessage: 'No executed supplier entries linked.' },
        financialSummary,
        amountInWords: formatAmountInWords(f.netPayable),
        narration: cleanDocText(bill.remarks),
        notesAndTerms: [],
        bankDetails: null,
        signatures: { preparedBy: cleanDocText(bill.createdBy), authorizedSignatoryLabel: 'Verified By (Accounts)', showSignatureImage: false },
        sourceRecord: bill,
      };
    }

    // 5. RECOVERY PAYMENT RECEIPT (A4 or A5 Receipt)
    if (documentType === 'recovery-receipt') {
      const receipt =
        rawRecord ||
        (db.cashReceipts || []).find((r) => r.id === documentId && (!companyId || r.companyId === companyId));
      if (!receipt) throw new Error('Recovery receipt not found.');
      const cli = clientMap[receipt.clientId] || {};
      const exec = empMap[receipt.executiveId] || {};
      const allocs = (db.receiptAllocations || []).filter((a) => a.receiptId === receipt.id);
      const billsById = Object.fromEntries((db.clientBills || []).map((b) => [b.id, b]));

      const allocRows = allocs.map((a) => {
        const b = billsById[a.clientBillId] || {};
        const invTotal = Number(b.totalAmount ?? b.grandTotal ?? 0);
        const allocAmt = Number(a.amount || 0);
        return {
          billNumber: a.billNumber || b.billNumber || a.clientBillId,
          billDate: formatDocDate(b.billDate),
          invoiceAmount: invTotal,
          allocatedAmount: allocAmt,
          remainingApprox: Math.max(0, fromPaise(toPaise(invTotal) - toPaise(allocAmt))),
        };
      });

      const totalAllocated = allocRows.reduce((s, r) => s + r.allocatedAmount, 0);
      const receivedTotal = Number(receipt.amount || 0);
      const unallocated = Math.max(0, fromPaise(toPaise(receivedTotal) - toPaise(totalAllocated)));

      return {
        documentType,
        companyId,
        templateCategory: 'receipt',
        title: 'PAYMENT RECEIPT',
        subtitle: receipt.clearingStatus || (receipt.paymentMode === 'Cheque' ? 'Cheque Subject to Clearance' : 'Client Recovery Acknowledgement'),
        documentNumber: receipt.receiptNumber || receipt.id,
        documentDate: receipt.receiptDate,
        status: receipt.status || 'Posted',
        watermarkText:
          receipt.status === 'Reversed' || receipt.status === 'Cancelled'
            ? `${receipt.status.toUpperCase()} RECEIPT`
            : receipt.paymentMode === 'Cheque' && receipt.clearingStatus !== 'Cleared'
              ? 'UNCLEARED CHEQUE — SUBJECT TO REALIZATION'
              : '',
        recommendedPaperSize: query.paperSize === 'A5' ? 'A5' : 'A4',
        recommendedOrientation: 'portrait',
        companySnapshot: withBranchSnap(receipt.branchId),
        branchLabel: branchDisplay(receipt.branchId),
        metadata: [
          { label: 'Receipt No', value: receipt.receiptNumber || receipt.id },
          { label: 'Receipt Date', value: formatDocDate(receipt.receiptDate) },
          { label: 'Payment Mode', value: receipt.paymentMode || receipt.paymentMethod || 'Cash' },
          { label: 'Reference / Cheque', value: cleanDocText(receipt.referenceNumber || receipt.chequeNumber) },
          { label: 'Executive', value: cleanDocText(exec.name || receipt.executiveName) },
          { label: 'Clearing Status', value: cleanDocText(receipt.clearingStatus, receipt.paymentMode === 'Cheque' ? 'Pending Clearance' : 'Confirmed') },
        ],
        partyDetails: {
          heading: 'Received With Thanks From',
          name: cleanDocText(cli.name || receipt.clientName),
          addressLines: [joinNonEmpty([cli.address1, cli.cityName, cli.stateName])],
          gstin: cleanDocText(cli.gstin),
          mobile: cleanDocText(cli.mobile || cli.phone),
          email: cleanDocText(cli.email),
        },
        table: {
          columns: [
            { key: 'billNumber', label: 'Invoice #' },
            { key: 'billDate', label: 'Invoice Date' },
            { key: 'invoiceAmount', label: 'Invoice Total', align: 'right', isCurrency: true },
            { key: 'allocatedAmount', label: 'Allocated Amount', align: 'right', isCurrency: true },
            { key: 'remainingApprox', label: 'Balance After Alloc', align: 'right', isCurrency: true },
          ],
          rows: allocRows,
          emptyMessage: 'On-account / unallocated advance receipt (no specific invoices linked).',
        },
        financialSummary: [
          { label: 'Amount Allocated to Invoices', value: totalAllocated },
          ...(unallocated > 0 ? [{ label: 'Unallocated Advance Balance', value: unallocated }] : []),
          { label: 'Total Amount Received', value: receivedTotal, highlight: true },
        ],
        amountInWords: formatAmountInWords(receivedTotal),
        narration: cleanDocText(receipt.narration || receipt.remarks),
        notesAndTerms: splitTermsLines(settings.terms?.receiptNotes),
        bankDetails: null,
        signatures: {
          preparedBy: cleanDocText(receipt.createdBy),
          authorizedSignatoryLabel: 'Authorized Receiver / Cashier',
          showSignatureImage: receipt.status === 'Posted' || receipt.status === 'Confirmed',
        },
        sourceRecord: receipt,
      };
    }

    // 6. ACCOUNTING VOUCHERS (CR, BD, CP, BP)
    if (['cash-receipt', 'bank-deposit', 'cash-payment', 'bank-payment'].includes(documentType)) {
      const voucher = rawRecord || (await voucherService.getVoucherById(documentId, companyId));
      if (!voucher) throw new Error('Accounting voucher not found.');
      const showInternalJE = query.showInternalJE === '1' && perms.canViewInternalCommercials;
      const partyLabel =
        voucher.voucherType === 'Cash Receipt'
          ? 'Received From'
          : voucher.voucherType === 'Bank Deposit'
            ? 'Source Account (Contra)'
            : 'Paid To';

      return {
        documentType,
        companyId,
        templateCategory: 'voucher',
        title: `${String(voucher.voucherType || '').toUpperCase()} VOUCHER`,
        subtitle: voucher.voucherType === 'Bank Deposit' ? 'Internal Cash-to-Bank Contra Transfer (Non-Income)' : '',
        documentNumber: voucher.voucherNumber,
        documentDate: voucher.transactionDate,
        status: voucher.status,
        watermarkText: voucher.status === 'Draft' || voucher.status === 'Reversed' || voucher.status === 'Cancelled' ? `${voucher.status.toUpperCase()} VOUCHER` : '',
        recommendedPaperSize: query.paperSize === 'A5' ? 'A5' : 'A4',
        recommendedOrientation: 'portrait',
        companySnapshot: withBranchSnap(voucher.branchId),
        branchLabel: branchDisplay(voucher.branchId),
        metadata: [
          { label: 'Voucher No', value: voucher.voucherNumber },
          { label: 'Transaction Date', value: formatDocDate(voucher.transactionDate) },
          { label: 'Branch', value: branchDisplay(voucher.branchId) },
          { label: voucher.voucherType === 'Bank Deposit' ? 'Destination Bank' : 'Primary Cash/Bank A/c', value: voucher.primaryAccountName },
          { label: 'Payment Mode', value: voucher.paymentMode },
          { label: 'Cheque / UTR Ref', value: cleanDocText(voucher.chequeNumber || voucher.referenceNumber) },
          ...(voucher.chequeDate ? [{ label: 'Cheque Date / Bank', value: `${formatDocDate(voucher.chequeDate)} ${cleanDocText(voucher.chequeBank)}` }] : []),
        ],
        partyDetails: {
          heading: partyLabel,
          name: cleanDocText(voucher.partyName),
        },
        table: {
          columns: [
            { key: 'sno', label: 'S.No' },
            { key: 'accountName', label: 'Account' },
            { key: 'particulars', label: 'Particulars' },
            { key: 'amount', label: 'Amount', align: 'right', isCurrency: true },
          ],
          rows: (voucher.rows || []).map((r, i) => ({
            sno: i + 1,
            accountName: cleanDocText(r.accountName || r.accountId),
            particulars: cleanDocText(r.particulars || r.narration, '—'),
            amount: Number(r.amount || 0),
          })),
        },
        financialSummary: [{ label: 'Voucher Grand Total', value: Number(voucher.grandTotal || 0), highlight: true }],
        amountInWords: formatAmountInWords(voucher.grandTotal || 0),
        narration: cleanDocText(voucher.narration),
        notesAndTerms: splitTermsLines(settings.terms?.voucherNotes),
        bankDetails: null,
        journalEntries: showInternalJE ? voucher.journalEntries || [] : null,
        signatures: {
          preparedBy: cleanDocText(voucher.createdBy),
          authorizedSignatoryLabel: 'Authorized By',
          receivedByLabel: voucher.voucherType.includes('Payment') ? 'Receiver Signature' : '',
          showSignatureImage: voucher.status === 'Posted',
        },
        sourceRecord: voucher,
      };
    }

    // 7. PAYSLIP & HR REPORTS
    if (documentType === 'payslip') {
      if (!payrollService.getConfigSync().salaryModuleEnabled) {
        throw new Error('Optional Salary/Payslip module is currently disabled in Payroll Configuration.');
      }
      if (!perms.canViewPayrollDocuments) {
        throw new Error('Unauthorized: You do not have permission to view payroll salary documents.');
      }
      const slip = rawRecord || (await payslipService.getPayslip(documentId, companyId));
      if (!slip) throw new Error('Payslip not found.');
      const model = payslipService.buildPayslipViewModel(slip, compSnap);
      const emp = empMap[slip.employeeId] || {};

      const rows = [
        ...(model.earningsBreakdown || []).map((e) => ({
          type: 'Earning',
          component: e.name,
          amount: Number(e.amount || 0),
        })),
        ...(model.deductionsBreakdown || []).map((d) => ({
          type: 'Deduction',
          component: d.name,
          amount: -Math.abs(Number(d.amount || 0)),
        })),
      ];

      return {
        documentType,
        companyId,
        templateCategory: 'payroll',
        title: `PAYSLIP — ${model.periodLabel}`,
        subtitle: 'Demonstration Salary Statement (Not an accounting payment voucher)',
        disclaimer: 'DEMONSTRATION PAYSLIP — SENSITIVE BANK & ID DETAILS MASKED',
        documentNumber: model.payslipNumber,
        documentDate: slip.finalizedAt || slip.createdAt || getPayrollTodayISO(),
        status: model.status || 'Draft',
        watermarkText: model.watermarkText,
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'portrait',
        companySnapshot: withBranchSnap(slip.branchKey || slip.branchId),
        branchLabel: branchDisplay(slip.branchKey || slip.branchId),
        metadata: [
          { label: 'Employee Name', value: model.employeeName },
          { label: 'Employee Code', value: model.employeeCode },
          { label: 'Department', value: model.departmentName },
          { label: 'Designation', value: model.designation },
          { label: 'Working / Paid Days', value: `${model.scheduledWorkingDays} / ${model.paidDays} (Unpaid: ${model.unpaidDays})` },
          { label: 'Bank A/c (Masked)', value: maskAccountNumber(emp.bankAccountNumber || '642891002314') },
        ],
        partyDetails: null,
        table: {
          columns: [
            { key: 'type', label: 'Type' },
            { key: 'component', label: 'Pay Component' },
            { key: 'amount', label: 'Amount', align: 'right', isCurrency: true },
          ],
          rows,
        },
        financialSummary: [
          { label: 'Gross Earnings', value: model.grossEarnings },
          { label: 'Total Deductions', value: -Math.abs(model.totalDeductions || 0), isDiscount: true },
          { label: 'Net Pay', value: model.netPay, highlight: true },
        ],
        amountInWords: model.netPayWords,
        narration: '',
        notesAndTerms: ['Confidential Employee Document — Statutory PF/ESI/TDS filings are external to frontend demo.'],
        bankDetails: null,
        signatures: {
          preparedBy: 'HR / Payroll Desk',
          authorizedSignatoryLabel: 'Authorized HR Signatory',
          showSignatureImage: model.status === 'Finalized',
        },
        sourceRecord: slip,
      };
    }

    if (documentType === 'attendance-report') {
      const rep =
        reportData ||
        (await attendanceReportService.getAttendanceReport({
          companyId,
          branchId: query.branchId || branchId,
          fromDate: query.fromDate,
          toDate: query.toDate,
          reportType: query.reportType || 'monthly',
        }));
      const cols = [
        { key: 'employeeCode', label: 'Code' },
        { key: 'employeeName', label: 'Employee Name' },
        { key: 'branchId', label: 'Branch' },
        { key: 'presentDays', label: 'Present', align: 'right' },
        { key: 'absentDays', label: 'Absent', align: 'right' },
        { key: 'leaveDays', label: 'Leave', align: 'right' },
        { key: 'holidayDays', label: 'Holiday/Off', align: 'right' },
        { key: 'notMarkedDays', label: 'Not Marked', align: 'right' },
      ];
      return {
        documentType,
        companyId,
        templateCategory: 'payroll',
        title: 'ATTENDANCE SUMMARY REPORT',
        subtitle: `Period: ${formatDocDate(query.fromDate)} to ${formatDocDate(query.toDate)}`,
        documentNumber: `ATT-${query.fromDate || 'CURR'}`,
        documentDate: getPayrollTodayISO(),
        status: 'Report',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(query.branchId || branchId),
        metadata: [
          { label: 'Branch Scope', value: branchDisplay(query.branchId || branchId) },
          { label: 'From Date', value: formatDocDate(query.fromDate) },
          { label: 'To Date', value: formatDocDate(query.toDate) },
        ],
        table: { columns: cols, rows: rep.rows || [] },
        financialSummary: [],
        notesAndTerms: [],
        signatures: { preparedBy: 'HR Desk', authorizedSignatoryLabel: 'HR Manager' },
        exportPayload: {
          sheetName: 'Attendance Report',
          headers: cols.map((c) => c.label),
          rows: (rep.rows || []).map((r) => cols.map((c) => r[c.key] ?? 0)),
          numericColumns: [3, 4, 5, 6, 7],
        },
        sourceRecord: rep,
      };
    }

    if (documentType === 'leave-report') {
      const rows =
        reportData?.rows ||
        (await leaveBalanceService.getLeaveBalanceReport({
          companyId,
          branchId: query.branchId || branchId,
          asOnDate: query.asOnDate || getPayrollTodayISO(),
        }));
      const cols = [
        { key: 'employeeCode', label: 'Code' },
        { key: 'employeeName', label: 'Employee Name' },
        { key: 'leaveTypeCode', label: 'Leave Type' },
        { key: 'openingBalance', label: 'Opening', align: 'right' },
        { key: 'accrued', label: 'Accrued', align: 'right' },
        { key: 'used', label: 'Used', align: 'right' },
        { key: 'closingBalance', label: 'Closing Balance', align: 'right' },
      ];
      return {
        documentType,
        companyId,
        templateCategory: 'payroll',
        title: 'LEAVE BALANCE & LEDGER REPORT',
        subtitle: `As On Date: ${formatDocDate(query.asOnDate || getPayrollTodayISO())}`,
        documentNumber: `LV-${query.asOnDate || getPayrollTodayISO()}`,
        documentDate: getPayrollTodayISO(),
        status: 'Report',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'portrait',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(query.branchId || branchId),
        table: { columns: cols, rows },
        financialSummary: [],
        notesAndTerms: [],
        signatures: { preparedBy: 'HR Desk', authorizedSignatoryLabel: 'HR Manager' },
        exportPayload: {
          sheetName: 'Leave Balances',
          headers: cols.map((c) => c.label),
          rows: rows.map((r) => cols.map((c) => r[c.key] ?? 0)),
          numericColumns: [3, 4, 5, 6],
        },
        sourceRecord: rows,
      };
    }

    // 8. FINANCIAL REPORTS & GST REGISTERS
    const bounds = getFYDateBounds(financialYearId);
    const effFrom = query.fromDate || bounds.startDate;
    const effTo = query.toDate || getAccountingTodayISO(financialYearId);
    const repBranch = query.branchId || branchId;

    if (documentType === 'bank-book') {
      const res =
        reportData ||
        (await bankBookService.getBankBook({
          companyId,
          branchId: repBranch,
          financialYearId,
          bankAccountId: query.bankAccountId || '',
          fromDate: effFrom,
          toDate: effTo,
        }));
      const flatRows = (res.sections || []).flatMap((sec) =>
        (sec.rows || []).map((r) => ({ ...r, bankName: sec.account.name }))
      );
      const cols = [
        { key: 'transactionDate', label: 'Date' },
        { key: 'bankName', label: 'Bank Account' },
        { key: 'voucherNumber', label: 'Voucher #' },
        { key: 'transactionType', label: 'Type' },
        { key: 'counterparty', label: 'Party / Account' },
        { key: 'paymentMode', label: 'Mode' },
        { key: 'debitAmount', label: 'Deposit (Dr)', align: 'right', isCurrency: true },
        { key: 'creditAmount', label: 'Withdrawal (Cr)', align: 'right', isCurrency: true },
        { key: 'runningBalance', label: 'Balance', align: 'right', isCurrency: true },
      ];
      return {
        documentType,
        companyId,
        templateCategory: 'report',
        title: 'BANK BOOK REPORT',
        subtitle: `Period: ${formatDocDate(res.fromDate)} to ${formatDocDate(res.toDate)}`,
        documentNumber: `${res.fromDate}_to_${res.toDate}`,
        documentDate: effTo,
        status: 'Posted Only',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(repBranch),
        metadata: [
          { label: 'Financial Year', value: financialYearId },
          { label: 'Branch Scope', value: repBranch },
          { label: 'Period', value: `${formatDocDate(res.fromDate)} – ${formatDocDate(res.toDate)}` },
        ],
        table: {
          columns: cols,
          rows: flatRows.map((r) => ({ ...r, transactionDate: formatDocDate(r.transactionDate) })),
        },
        financialSummary: [
          { label: 'Opening Bank Balance', value: res.summary?.openingBalance || 0 },
          { label: 'Total Deposits (Dr)', value: res.summary?.totalDeposits || 0 },
          { label: 'Total Withdrawals (Cr)', value: res.summary?.totalWithdrawals || 0 },
          { label: `Closing Balance (${res.summary?.closingDrCr || 'Dr'})`, value: res.summary?.closingBalance || 0, highlight: true },
        ],
        exportPayload: {
          sheetName: 'Bank Book',
          headers: cols.map((c) => c.label),
          rows: flatRows.map((r) => cols.map((c) => r[c.key])),
          numericColumns: [6, 7, 8],
        },
        sourceRecord: res,
      };
    }

    if (documentType === 'cash-book') {
      const res =
        reportData ||
        (await cashBookService.getCashBook({
          companyId,
          branchId: repBranch,
          financialYearId,
          fromDate: effFrom,
          toDate: effTo,
        }));
      const flatRows = (res.sections || []).flatMap((sec) =>
        (sec.rows || []).map((r) => ({ ...r, cashAccount: sec.account.name }))
      );
      const cols = [
        { key: 'transactionDate', label: 'Date' },
        { key: 'cashAccount', label: 'Cash Account' },
        { key: 'voucherNumber', label: 'Voucher #' },
        { key: 'transactionType', label: 'Type' },
        { key: 'particulars', label: 'Particulars' },
        { key: 'debitAmount', label: 'Receipt (Dr)', align: 'right', isCurrency: true },
        { key: 'creditAmount', label: 'Payment (Cr)', align: 'right', isCurrency: true },
        { key: 'runningBalance', label: 'Cash Balance', align: 'right', isCurrency: true },
      ];
      return {
        documentType,
        companyId,
        templateCategory: 'report',
        title: 'CASH BOOK REPORT',
        subtitle: `Period: ${formatDocDate(res.fromDate)} to ${formatDocDate(res.toDate)}`,
        documentNumber: `${res.fromDate}_to_${res.toDate}`,
        documentDate: effTo,
        status: 'Posted Only',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(repBranch),
        table: {
          columns: cols,
          rows: flatRows.map((r) => ({ ...r, transactionDate: formatDocDate(r.transactionDate) })),
        },
        financialSummary: [
          { label: 'Opening Cash Balance', value: res.summary?.openingBalance || 0 },
          { label: 'Total Receipts (Dr)', value: res.summary?.totalReceipts || 0 },
          { label: 'Total Payments / Contra (Cr)', value: res.summary?.totalPayments || 0 },
          { label: `Closing Cash (${res.summary?.closingDrCr || 'Dr'})`, value: res.summary?.closingBalance || 0, highlight: true },
        ],
        exportPayload: {
          sheetName: 'Cash Book',
          headers: cols.map((c) => c.label),
          rows: flatRows.map((r) => cols.map((c) => r[c.key])),
          numericColumns: [5, 6, 7],
        },
        sourceRecord: res,
      };
    }

    if (documentType === 'day-book') {
      const res =
        reportData ||
        (await financialReportService.getDayBook({
          companyId,
          branchId: repBranch,
          financialYearId,
          fromDate: effFrom,
          toDate: effTo,
        }));
      const cols = [
        { key: 'postingDate', label: 'Date' },
        { key: 'voucherNumber', label: 'Voucher #' },
        { key: 'sourceDocumentType', label: 'Type' },
        { key: 'accountName', label: 'Account' },
        { key: 'narration', label: 'Narration' },
        { key: 'debitAmount', label: 'Debit (Dr)', align: 'right', isCurrency: true },
        { key: 'creditAmount', label: 'Credit (Cr)', align: 'right', isCurrency: true },
      ];
      return {
        documentType,
        companyId,
        templateCategory: 'report',
        title: 'DAY BOOK (CHRONOLOGICAL JOURNAL)',
        subtitle: `Period: ${formatDocDate(res.fromDate)} to ${formatDocDate(res.toDate)}`,
        documentNumber: `${res.fromDate}_to_${res.toDate}`,
        documentDate: effTo,
        status: res.summary?.isBalanced ? 'Balanced' : 'Review',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(repBranch),
        table: {
          columns: cols,
          rows: (res.rows || []).map((r) => ({ ...r, postingDate: formatDocDate(r.postingDate) })),
        },
        financialSummary: [
          { label: 'Total Debits (Dr)', value: res.summary?.totalDebit || 0 },
          { label: 'Total Credits (Cr)', value: res.summary?.totalCredit || 0, highlight: true },
        ],
        exportPayload: {
          sheetName: 'Day Book',
          headers: cols.map((c) => c.label),
          rows: (res.rows || []).map((r) => cols.map((c) => r[c.key])),
          numericColumns: [5, 6],
        },
        sourceRecord: res,
      };
    }

    if (documentType === 'trial-balance') {
      const res =
        reportData ||
        (await financialReportService.getTrialBalance({
          companyId,
          branchId: repBranch,
          financialYearId,
          fromDate: effFrom,
          toDate: effTo,
        }));
      const cols = [
        { key: 'accountCode', label: 'Code' },
        { key: 'accountName', label: 'Account Name' },
        { key: 'accountGroupName', label: 'Group' },
        { key: 'openingDebit', label: 'Open Dr', align: 'right', isCurrency: true },
        { key: 'openingCredit', label: 'Open Cr', align: 'right', isCurrency: true },
        { key: 'periodDebit', label: 'Period Dr', align: 'right', isCurrency: true },
        { key: 'periodCredit', label: 'Period Cr', align: 'right', isCurrency: true },
        { key: 'closingDebit', label: 'Close Dr', align: 'right', isCurrency: true },
        { key: 'closingCredit', label: 'Close Cr', align: 'right', isCurrency: true },
      ];
      return {
        documentType,
        companyId,
        templateCategory: 'report',
        title: 'TRIAL BALANCE',
        subtitle: `Period: ${formatDocDate(res.fromDate)} to ${formatDocDate(res.toDate)}`,
        documentNumber: `${res.fromDate}_to_${res.toDate}`,
        documentDate: effTo,
        status: res.totals?.isBalanced ? 'Balanced (Dr = Cr)' : 'Scope Imbalance',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(repBranch),
        warnings: res.branchScopeIncomplete
          ? ['Branch-scoped imbalance due to consolidated entity opening balances. Use Branch = ALL for complete entity balance.']
          : [],
        table: {
          columns: cols,
          rows: res.rows || [],
          totalsRow: {
            accountCode: '',
            accountName: 'GRAND TOTAL',
            accountGroupName: '',
            ...(res.totals || {}),
          },
        },
        financialSummary: [
          { label: 'Total Closing Debits', value: res.totals?.closingDebit || 0 },
          { label: 'Total Closing Credits', value: res.totals?.closingCredit || 0, highlight: true },
        ],
        exportPayload: {
          sheetName: 'Trial Balance',
          headers: cols.map((c) => c.label),
          rows: (res.rows || []).map((r) => cols.map((c) => r[c.key])),
          numericColumns: [3, 4, 5, 6, 7, 8],
        },
        sourceRecord: res,
      };
    }

    if (documentType === 'accounts-ledger' || documentType === 'group-ledger') {
      const isGrp = documentType === 'group-ledger';
      const res =
        reportData ||
        (isGrp
          ? await ledgerService.getGroupAccountsLedger({
              companyId,
              branchId: repBranch,
              financialYearId,
              accountGroupId: query.accountGroupId || '',
              fromDate: effFrom,
              toDate: effTo,
            })
          : await ledgerService.getAccountsLedger({
              companyId,
              branchId: repBranch,
              financialYearId,
              accountIds: query.accountId && query.accountId !== 'ALL' ? [query.accountId] : [],
              fromDate: effFrom,
              toDate: effTo,
            }));

      const sections = res.sections || res.rows || [];
      const flatRows = sections.flatMap((sec) =>
        (sec.rows || []).map((r) => ({
          ...r,
          accountName: sec.accountName,
          postingDate: formatDocDate(r.postingDate),
          balDisplay: `${r.runningBalance.toFixed(2)} ${r.runningDrCr}`,
        }))
      );
      const cols = [
        { key: 'accountName', label: 'Account' },
        { key: 'postingDate', label: 'Date' },
        { key: 'voucherNumber', label: 'Voucher #' },
        { key: 'voucherType', label: 'Type' },
        { key: 'particulars', label: 'Particulars' },
        { key: 'debitAmount', label: 'Debit (Dr)', align: 'right', isCurrency: true },
        { key: 'creditAmount', label: 'Credit (Cr)', align: 'right', isCurrency: true },
        { key: 'balDisplay', label: 'Running Balance', align: 'right' },
      ];
      return {
        documentType,
        companyId,
        templateCategory: 'report',
        title: isGrp ? 'ACCOUNTS LEDGER — GROUP' : 'ACCOUNTS LEDGER',
        subtitle: `Period: ${formatDocDate(res.fromDate)} to ${formatDocDate(res.toDate)}`,
        documentNumber: `${res.fromDate}_to_${res.toDate}`,
        documentDate: effTo,
        status: 'Posted Only',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(repBranch),
        table: { columns: cols, rows: flatRows },
        financialSummary: res.totals
          ? [
              { label: 'Total Debits', value: res.totals.totalDebit || 0 },
              { label: 'Total Credits', value: res.totals.totalCredit || 0 },
              { label: `Closing Balance (${res.totals.closingDrCr || 'Dr'})`, value: res.totals.closingBalance || 0, highlight: true },
            ]
          : [],
        exportPayload: {
          sheetName: isGrp ? 'Group Ledger' : 'Accounts Ledger',
          headers: cols.map((c) => c.label),
          rows: flatRows.map((r) => cols.map((c) => r[c.key])),
          numericColumns: [5, 6],
        },
        sourceRecord: res,
      };
    }

    if (documentType === 'gst-register-print' || documentType === 'gst-register-electronic') {
      const mediaType = documentType === 'gst-register-electronic' ? 'Electronic' : 'Print';
      const res =
        reportData ||
        (mediaType === 'Electronic'
          ? await gstRegisterService.getElectronicMediaGSTRegister({
              companyId,
              branchId: repBranch,
              financialYearId,
              fromDate: effFrom,
              toDate: effTo,
            })
          : await gstRegisterService.getPrintMediaGSTRegister({
              companyId,
              branchId: repBranch,
              financialYearId,
              fromDate: effFrom,
              toDate: effTo,
            }));

      const cols = [
        { key: 'billNumber', label: 'Invoice #' },
        { key: 'billDate', label: 'Date' },
        { key: 'clientName', label: 'Client Name' },
        { key: 'gstin', label: 'GSTIN' },
        { key: 'placeOfSupply', label: 'Place of Supply' },
        { key: 'hsnSac', label: 'HSN/SAC' },
        { key: 'taxableValue', label: 'Taxable Value', align: 'right', isCurrency: true },
        { key: 'cgstAmount', label: 'CGST', align: 'right', isCurrency: true },
        { key: 'sgstAmount', label: 'SGST', align: 'right', isCurrency: true },
        { key: 'igstAmount', label: 'IGST', align: 'right', isCurrency: true },
        { key: 'totalGst', label: 'Total GST', align: 'right', isCurrency: true },
        { key: 'invoiceTotal', label: 'Invoice Total', align: 'right', isCurrency: true },
      ];
      const s = res.summary || {};

      return {
        documentType,
        companyId,
        templateCategory: 'report',
        title: `GST REGISTER — ${mediaType.toUpperCase()} MEDIA`,
        subtitle: 'Internal Tax Summary from Saved Billing Snapshots (Not a government GST return filing)',
        disclaimer: 'Derived from saved invoice tax snapshots without recalculating historical GST.',
        documentNumber: `${res.fromDate}_to_${res.toDate}`,
        documentDate: effTo,
        status: `${s.totalDocuments || 0} Documents`,
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(repBranch),
        table: {
          columns: cols,
          rows: (res.rows || []).map((r) => ({ ...r, billDate: formatDocDate(r.billDate) })),
          totalsRow: {
            billNumber: 'TOTAL',
            billDate: '',
            clientName: '',
            gstin: '',
            placeOfSupply: '',
            hsnSac: '',
            taxableValue: s.taxableValue || 0,
            cgstAmount: s.cgstAmount || 0,
            sgstAmount: s.sgstAmount || 0,
            igstAmount: s.igstAmount || 0,
            totalGst: s.totalGst || 0,
            invoiceTotal: s.invoiceTotal || 0,
          },
        },
        financialSummary: [
          { label: 'Taxable Value', value: s.taxableValue || 0 },
          { label: 'Total CGST + SGST + IGST', value: s.totalGst || 0 },
          { label: 'Gross Invoice Total', value: s.invoiceTotal || 0, highlight: true },
        ],
        exportPayload: {
          sheetName: `${mediaType} GST Register`,
          headers: cols.map((c) => c.label),
          rows: (res.rows || []).map((r) => cols.map((c) => r[c.key])),
          numericColumns: [6, 7, 8, 9, 10, 11],
        },
        sourceRecord: res,
      };
    }

    if (documentType === 'outstanding-statement') {
      const asOn = query.asOnDate || getAccountingTodayISO(financialYearId);
      const res =
        reportData ||
        (await recoveryService.getOutstandingStatement({
          companyId,
          branchId: repBranch,
          financialYearId,
          asOnDate: asOn,
        }));
      const model = buildCanonicalStatementModel({
        company: compSnap,
        branchId: repBranch,
        asOnDate: asOn,
        reportMode: 'invoice',
        invoiceRows: res.invoiceRows || [],
        clientRows: res.clientRows || [],
        summary: res.summary || {},
        populationLabel: res.populationLabel || 'Active Issued Receivables',
      });
      const cols = model.columns.map((lbl, idx) => ({
        key: `c${idx}`,
        label: lbl,
        align: idx >= 4 && idx <= 7 ? 'right' : 'left',
        isCurrency: idx >= 4 && idx <= 7,
      }));
      const rows = (res.invoiceRows || []).map((r, i) => ({
        c0: i + 1,
        c1: r.billNumber,
        c2: formatDocDate(r.billDate),
        c3: r.clientName,
        c4: Number(r.invoiceAmount || 0),
        c5: Number(r.receivedAmount || 0),
        c6: Number(r.outstandingAmount || 0),
        c7: Number(r.overdueDays || 0),
        c8: r.ageingBucket || '',
        c9: r.paymentStatus || '',
      }));
      return {
        documentType,
        companyId,
        templateCategory: 'report',
        title: model.title,
        subtitle: model.subtitle,
        documentNumber: `OS-${asOn}`,
        documentDate: asOn,
        status: 'As On Snapshot',
        recommendedPaperSize: 'A4',
        recommendedOrientation: 'landscape',
        companySnapshot: compSnap,
        branchLabel: branchDisplay(repBranch),
        table: { columns: cols, rows },
        financialSummary: [
          { label: 'Total Outstanding Receivables', value: res.summary?.totalOutstanding || 0, highlight: true },
        ],
        exportPayload: {
          sheetName: 'Outstanding Statement',
          headers: cols.map((c) => c.label),
          rows: rows.map((r) => cols.map((c) => r[c.key])),
          numericColumns: [4, 5, 6, 7],
        },
        sourceRecord: res,
      };
    }

    throw new Error(`Unsupported document type: "${documentType}".`);
  },
};
