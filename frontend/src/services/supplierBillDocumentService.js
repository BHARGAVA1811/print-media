import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import { amountToIndianWords } from '../utils/clientBillCalculationUtils';
import { branchService } from './branchService';

function formatPdfCurrency(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${num < 0 ? '-' : ''}Rs. ${formatted}`;
}

/**
 * Single canonical Internal Supplier Bill Record model shared across Preview, Print, and PDF Download.
 * Strictly NEVER exposes Client Revenue / Agency Margin, and clearly identifies itself as an
 * internal verification record (not a replacement for the original supplier invoice).
 */
export function buildCanonicalSupplierBillModel(bill, company = null) {
  if (!bill) return null;
  const isElectronic = bill.mediaType === 'Electronic';
  const lifecycleStatus = bill.lifecycleStatus || 'Recorded';
  const watermarkText =
    lifecycleStatus === 'Draft'
      ? 'DRAFT SUPPLIER RECORD — NOT POSTED'
      : lifecycleStatus === 'Cancelled'
        ? 'CANCELLED SUPPLIER RECORD'
        : '';

  const columns = isElectronic
    ? [
        '#',
        'RO No. & Date',
        'Channel & Programme',
        'Slot / Dur',
        'Client',
        'Rate Basis / Rate',
        'Expected Cost',
        'Actual Cost',
        'Variance',
      ]
    : [
        '#',
        'RO No. & Publish Date',
        'Publication & Edition',
        'Client & Position',
        'Size',
        'Pub. Rate',
        'Expected Cost',
        'Actual Cost',
        'Variance',
      ];

  const rows = (bill.entries || []).map((e, idx) => {
    const variance = Number(e.costVariance ?? Number(e.actualSupplierCost || 0) - Number(e.expectedSupplierCost || 0));
    if (isElectronic) {
      const slot =
        e.timeFrom && e.timeTo
          ? `${formatTime12Hour(e.timeFrom)} - ${formatTime12Hour(e.timeTo)}`
          : '—';
      return {
        raw: e,
        cells: [
          String(idx + 1),
          `${e.releaseOrderNumber || '—'}\n${formatDateDDMMYYYY(e.executionDate)}`,
          `${e.channelSnapshot || '—'}\n${e.programmeSnapshot || ''}`.trim(),
          `${slot}\n${e.duration || 0}s`,
          bill.clientName || e.clientId || '—',
          `${formatPdfCurrency(e.expectedSupplierRate)}\n(${e.rateBasis || 'Per 10 Sec'})`,
          formatPdfCurrency(e.expectedSupplierCost),
          formatPdfCurrency(e.actualSupplierCost),
          `${variance > 0 ? '+' : ''}${formatPdfCurrency(variance)}`,
        ],
        uiCells: [
          String(idx + 1),
          `${e.releaseOrderNumber || '—'} · ${formatDateDDMMYYYY(e.executionDate)}`,
          `${e.channelSnapshot || '—'} (${e.programmeSnapshot || '—'})`,
          `${slot} · ${e.duration || 0}s`,
          bill.clientName || e.clientId || '—',
          `${formatCurrencyINR(e.expectedSupplierRate)} (${e.rateBasis || 'Per 10 Sec'})`,
          formatCurrencyINR(e.expectedSupplierCost),
          formatCurrencyINR(e.actualSupplierCost),
          `${variance > 0 ? '+' : ''}${formatCurrencyINR(variance)}`,
        ],
      };
    }

    return {
      raw: e,
      cells: [
        String(idx + 1),
        `${e.releaseOrderNumber || '—'}\n${formatDateDDMMYYYY(e.executionDate)}`,
        `${e.publicationSnapshot || '—'}\n${e.editionSnapshot || ''}`.trim(),
        `${bill.clientName || e.clientId || '—'}\n${e.positionSnapshot || ''}`.trim(),
        e.advertisementSize || '—',
        formatPdfCurrency(e.expectedSupplierRate),
        formatPdfCurrency(e.expectedSupplierCost),
        formatPdfCurrency(e.actualSupplierCost),
        `${variance > 0 ? '+' : ''}${formatPdfCurrency(variance)}`,
      ],
      uiCells: [
        String(idx + 1),
        `${e.releaseOrderNumber || '—'} · ${formatDateDDMMYYYY(e.executionDate)}`,
        `${e.publicationSnapshot || '—'} (${e.editionSnapshot || '—'})`,
        `${bill.clientName || e.clientId || '—'} — ${e.positionSnapshot || '—'}`,
        e.advertisementSize || '—',
        formatCurrencyINR(e.expectedSupplierRate),
        formatCurrencyINR(e.expectedSupplierCost),
        formatCurrencyINR(e.actualSupplierCost),
        `${variance > 0 ? '+' : ''}${formatCurrencyINR(variance)}`,
      ],
    };
  });

  const tb = bill.taxBreakdown || {};
  const taxLines = [];
  if (bill.taxType === 'IGST') {
    taxLines.push({
      label: `IGST (${tb.igstRate ?? bill.taxPercentage ?? 0}%)`,
      amount: Number(tb.igstAmount ?? bill.taxAmount ?? 0),
    });
  } else if (bill.taxType === 'EXEMPT') {
    taxLines.push({ label: 'Tax Exempt (0%)', amount: 0 });
  } else {
    taxLines.push({
      label: `CGST (${tb.cgstRate ?? (bill.taxPercentage || 0) / 2}%)`,
      amount: Number(tb.cgstAmount ?? Number(bill.taxAmount || 0) / 2),
    });
    taxLines.push({
      label: `SGST (${tb.sgstRate ?? (bill.taxPercentage || 0) / 2}%)`,
      amount: Number(tb.sgstAmount ?? Number(bill.taxAmount || 0) / 2),
    });
  }

  const netPayable = Number(bill.netPayable ?? bill.netAmount ?? 0);

  return {
    billId: bill.id,
    documentTitle: isElectronic ? 'CHANNEL BILL RECORD' : 'PUBLISHER BILL RECORD',
    disclaimer: 'Internal Supplier Bill Record — Not a Replacement for the Original Supplier Invoice',
    internalReferenceNumber: bill.internalReferenceNumber || '—',
    supplierBillNumber: bill.supplierBillNumber || bill.billNumber || '—',
    supplierReferenceNumber: bill.supplierReferenceNumber || '',
    mediaType: bill.mediaType,
    lifecycleStatus,
    watermarkText,
    billDateLabel: formatDateDDMMYYYY(bill.billDate || bill.transactionDate),
    dueDateLabel: bill.dueDate ? formatDateDDMMYYYY(bill.dueDate) : '—',
    billReceivedDateLabel: bill.billReceivedDate ? formatDateDDMMYYYY(bill.billReceivedDate) : '—',
    companyInfo: (() => {
      const resolvedBranch = bill.branchId
        ? branchService.resolveBranchByKey(bill.branchId, bill.companyId || company?.id || '')
        : null;
      const branchAddr = [
        resolvedBranch?.addressLine1,
        resolvedBranch?.addressLine2,
        resolvedBranch?.location,
      ]
        .filter(Boolean)
        .join(', ');
      return {
        initials: company?.initials || 'KC',
        legalName: company?.name || 'Agency Entity',
        addressLine: branchAddr || company?.location || '',
        branchName: resolvedBranch?.name || bill.branchId || '',
        gstin:
          resolvedBranch?.gstRegistrationStatus === 'Separate Registration' && resolvedBranch?.gstin
            ? resolvedBranch.gstin
            : resolvedBranch?.gstin || company?.gstin || '',
      };
    })(),
    supplierInfo: {
      name: bill.supplierNameSnapshot || bill.supplierName || '—',
      address: bill.supplierAddressSnapshot || '',
      state: bill.supplierState || '',
      placeOfSupply: bill.placeOfSupply || '',
      gstin: bill.supplierGstinSnapshot || '',
      clientName: bill.clientName || '',
    },
    columns,
    rows,
    financials: {
      expectedCost: Number(bill.expectedCost || 0),
      actualGrossAmount: Number(bill.actualGrossAmount || 0),
      costVariance: Number(bill.costVariance || 0),
      tradeDiscountAmount: Number(bill.tradeDiscountAmount || 0),
      additionalDiscountAmount: Number(bill.additionalDiscountAmount || 0),
      discountAmount: Number(bill.discountAmount || 0),
      boxAndPostage: Number(bill.boxAndPostage || 0),
      miscellaneousCharges: Number(bill.miscellaneousCharges || 0),
      otherCharges: Number(bill.otherCharges || 0),
      taxableAmount: Number(bill.taxableAmount || 0),
      taxLines,
      legacyCessAmount: Number(bill.legacyCessAmount || 0),
      roundOff: Number(bill.roundOff || 0),
      netPayable,
      supplierInvoiceStatedTotal: bill.supplierInvoiceStatedTotal,
      reconciliationDifference: Number(bill.reconciliationDifference || 0),
      reconciliationReason: bill.reconciliationReason || '',
      amountInWords: amountToIndianWords(netPayable),
    },
    verification: {
      createdBy: bill.createdBy || 'admin',
      recordedBy: bill.recordedBy || '',
      remarks: bill.remarks || '',
    },
  };
}

export const supplierBillDocumentService = {
  buildCanonicalSupplierBillModel,

  async downloadSupplierBillPdf(bill, company = null) {
    const model = buildCanonicalSupplierBillModel(bill, company);
    if (!model) throw new Error('Supplier bill data unavailable.');

    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 12;

    doc.setFillColor(15, 23, 42);
    doc.rect(marginX, 12, pageWidth - marginX * 2, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(model.companyInfo.legalName, marginX + 5, 19);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.text(
      [model.companyInfo.addressLine, `Branch: ${model.companyInfo.branchName}`].filter(Boolean).join('  |  '),
      marginX + 5,
      25
    );
    doc.setFontSize(7.5);
    doc.setTextColor(253, 224, 71);
    doc.text(model.disclaimer, marginX + 5, 30.5);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(model.documentTitle, pageWidth - marginX - 5, 19.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Ref: ${model.internalReferenceNumber}`, pageWidth - marginX - 5, 25.5, { align: 'right' });

    const y = 39;
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.rect(marginX, y, (pageWidth - marginX * 2) * 0.56 - 2, 34, 'FD');
    doc.rect(marginX + (pageWidth - marginX * 2) * 0.56 + 2, y, (pageWidth - marginX * 2) * 0.44 - 2, 34, 'FD');

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('SUPPLIER / VENDOR', marginX + 4, y + 6);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.text(model.supplierInfo.name, marginX + 4, y + 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const supLines = doc.splitTextToSize(
      [
        model.supplierInfo.address,
        model.supplierInfo.gstin ? `GSTIN: ${model.supplierInfo.gstin}` : '',
        model.supplierInfo.clientName ? `Related Client: ${model.supplierInfo.clientName}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      (pageWidth - marginX * 2) * 0.56 - 10
    );
    doc.text(supLines.slice(0, 4), marginX + 4, y + 17);

    const rx = marginX + (pageWidth - marginX * 2) * 0.56 + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('SUPPLIER INVOICE DETAILS', rx, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8.3);
    doc.text(`Supplier Bill No: ${model.supplierBillNumber}`, rx, y + 12);
    doc.text(`Bill Date: ${model.billDateLabel}  |  Due: ${model.dueDateLabel}`, rx, y + 17.5);
    doc.text(`Received Date: ${model.billReceivedDateLabel}`, rx, y + 23);
    if (model.supplierInfo.placeOfSupply) {
      doc.text(`Place of Supply: ${model.supplierInfo.placeOfSupply}`, rx, y + 28.5);
    }

    autoTable(doc, {
      startY: y + 39,
      margin: { left: marginX, right: marginX, bottom: 20 },
      head: [model.columns],
      body: model.rows.map((r) => r.cells),
      theme: 'grid',
      showHead: 'everyPage',
      styles: { fontSize: 7.4, cellPadding: 2, textColor: [15, 23, 42] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right', fontStyle: 'bold' },
        8: { halign: 'right' },
      },
    });

    let finalY = (doc.lastAutoTable?.finalY || y + 55) + 6;
    if (finalY + 58 > pageHeight - 15) {
      doc.addPage();
      finalY = 16;
    }

    const f = model.financials;
    const sumRows = [
      ['Expected Supplier Cost (RO)', formatPdfCurrency(f.expectedCost)],
      ['Actual Supplier Gross', formatPdfCurrency(f.actualGrossAmount)],
      ['Cost Variance', `${f.costVariance > 0 ? '+' : ''}${formatPdfCurrency(f.costVariance)}`],
    ];
    if (f.tradeDiscountAmount > 0) sumRows.push(['Trade Discount', `-${formatPdfCurrency(f.tradeDiscountAmount)}`]);
    if (f.additionalDiscountAmount > 0) sumRows.push(['Additional Discount', `-${formatPdfCurrency(f.additionalDiscountAmount)}`]);
    if (model.mediaType === 'Electronic' && f.discountAmount > 0 && f.tradeDiscountAmount === 0) {
      sumRows.push(['Discount', `-${formatPdfCurrency(f.discountAmount)}`]);
    }
    if (f.boxAndPostage > 0) sumRows.push(['Box & Postage', formatPdfCurrency(f.boxAndPostage)]);
    if (f.miscellaneousCharges > 0) sumRows.push(['Misc. Charges', formatPdfCurrency(f.miscellaneousCharges)]);
    sumRows.push(['Taxable Amount', formatPdfCurrency(f.taxableAmount)]);
    for (const tl of f.taxLines) sumRows.push([tl.label, formatPdfCurrency(tl.amount)]);
    if (f.legacyCessAmount > 0) sumRows.push(['Legacy Education Cess', formatPdfCurrency(f.legacyCessAmount)]);
    if (f.roundOff !== 0) sumRows.push(['Round Off', formatPdfCurrency(f.roundOff)]);
    sumRows.push(['NET PAYABLE AMOUNT', formatPdfCurrency(f.netPayable)]);

    const leftWidth = (pageWidth - marginX * 2) * 0.5;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, finalY, leftWidth, 40, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('NET PAYABLE IN WORDS', marginX + 4, finalY + 6);
    doc.setFontSize(8.2);
    doc.text(doc.splitTextToSize(f.amountInWords, leftWidth - 8), marginX + 4, finalY + 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.text(
      [
        f.supplierInvoiceStatedTotal !== null && f.supplierInvoiceStatedTotal !== undefined
          ? `Supplier Stated Total: ${formatPdfCurrency(f.supplierInvoiceStatedTotal)} (Diff: ${formatPdfCurrency(f.reconciliationDifference)})`
          : '',
        model.verification.recordedBy ? `Verified & Recorded By: ${model.verification.recordedBy}` : 'Status: Draft',
      ]
        .filter(Boolean)
        .join('\n'),
      marginX + 4,
      finalY + 26
    );

    autoTable(doc, {
      startY: finalY,
      margin: { left: marginX + leftWidth + 4, right: marginX },
      body: sumRows,
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.6, textColor: [15, 23, 42] },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
      didParseCell(hook) {
        if (hook.row.index === sumRows.length - 1) {
          hook.cell.styles.fillColor = [15, 23, 42];
          hook.cell.styles.textColor = [255, 255, 255];
          hook.cell.styles.fontStyle = 'bold';
        }
      },
    });

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i += 1) {
      doc.setPage(i);
      if (model.watermarkText) {
        doc.saveGraphicsState();
        doc.setFontSize(28);
        doc.setTextColor(220, 38, 38);
        doc.setFont('helvetica', 'bold');
        doc.text(model.watermarkText, pageWidth / 2, pageHeight / 2, { align: 'center', angle: 35 });
        doc.restoreGraphicsState();
      }
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${model.disclaimer}  |  Page ${i} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 7,
        { align: 'center' }
      );
    }

    const safeFile = `${String(model.internalReferenceNumber || 'supplier-bill').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    doc.save(safeFile);
    return safeFile;
  },

  async downloadSupplierRegisterPdf(bills = [], title = 'Supplier Bills Register', company = null) {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — ${title}`, 12, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Total Recorded Bills: ${bills.length}`, 12, 20);

    autoTable(doc, {
      startY: 25,
      margin: { left: 12, right: 12 },
      head: [['#', 'Bill Date', 'Supplier Bill No', 'Ref No', 'Supplier', 'Client', 'Branch', 'Gross', 'Discount', 'Tax', 'Net Payable', 'Paid', 'Outstanding', 'Status']],
      body: bills.map((b, i) => [
        String(i + 1),
        formatDateDDMMYYYY(b.billDate),
        b.supplierBillNumber,
        b.internalReferenceNumber,
        b.supplierName,
        b.clientName || '—',
        b.branchId,
        formatPdfCurrency(b.actualGrossAmount),
        formatPdfCurrency(b.discountAmount),
        formatPdfCurrency(b.taxAmount),
        formatPdfCurrency(b.netPayable),
        formatPdfCurrency(b.paidAmount),
        formatPdfCurrency(b.outstandingPayable),
        b.isOverdue ? `${b.paymentStatus} (Overdue)` : b.paymentStatus,
      ]),
      styles: { fontSize: 7.2, cellPadding: 1.8 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      showHead: 'everyPage',
    });

    const safeFile = `${title.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`;
    doc.save(safeFile);
    return safeFile;
  },
};
