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
 * Single canonical view-model consumed by BOTH ClientInvoiceDocument.jsx (Preview & Print)
 * and PDF download (jspdf + autoTable) so layout, metadata, tables, and totals never diverge.
 * Strictly excludes confidential supplier costs, agency margin, and internal audit notes.
 */
export function buildCanonicalInvoiceModel(bill, company = null) {
  if (!bill) return null;

  const isElectronic = bill.mediaType === 'Electronic';
  const lifecycleStatus = bill.lifecycleStatus || 'Issued';
  const watermarkText =
    lifecycleStatus === 'Draft'
      ? 'DRAFT — NOT ISSUED FOR TAX ACCOUNTING'
      : lifecycleStatus === 'Cancelled'
        ? 'CANCELLED INVOICE'
        : '';

  const resolvedBranch = bill.branchId
    ? branchService.resolveBranchByKey(bill.branchId, bill.companyId || company?.id || '')
    : null;
  const branchAddressLine = [
    resolvedBranch?.addressLine1,
    resolvedBranch?.addressLine2,
    resolvedBranch?.location,
  ]
    .filter(Boolean)
    .join(', ');
  const applicableGstin =
    resolvedBranch?.gstRegistrationStatus === 'Separate Registration' && resolvedBranch?.gstin
      ? resolvedBranch.gstin
      : resolvedBranch?.gstin || company?.gstin || '';

  const isTaxInvoice =
    lifecycleStatus === 'Issued' &&
    bill.taxType !== 'EXEMPT' &&
    Boolean(applicableGstin);

  const documentTitle = isTaxInvoice ? 'TAX INVOICE' : 'CLIENT BILL / PROFORMA INVOICE';

  const companyInfo = {
    initials: company?.initials || 'KC',
    legalName: company?.name || 'Agency Entity',
    branchName: resolvedBranch?.name || bill.branchId || '',
    addressLine: branchAddressLine || company?.location || '',
    gstin: applicableGstin,
    // Never invent bank accounts, registration numbers, or contact numbers if unconfigured
    bankDetails: company?.bankDetails || null,
  };

  const clientInfo = {
    billingName: bill.billToClient || bill.billingNameSnapshot || bill.clientName || '—',
    legalClientName: bill.billingNameSnapshot || bill.clientName || '',
    address: bill.billingAddressSnapshot || '',
    city: bill.city || '',
    state: bill.billingState || '',
    stateCode: bill.stateCode || '',
    placeOfSupply: bill.placeOfSupply || '',
    gstin: bill.clientGstinSnapshot || '',
    mobile: bill.clientMobileSnapshot || '',
    email: bill.clientEmailSnapshot || '',
  };

  const columns = isElectronic
    ? [
        '#',
        'RO No. & Date',
        'Channel & Programme',
        'Slot / Time',
        'Spot / Category',
        'Dur',
        'Rate Basis / Rate',
        'Adv. Value',
        'Design',
        'Line Total',
      ]
    : [
        '#',
        'RO No. & Publish Date',
        'Publication & Edition',
        'Position / Description',
        'Size / Col CM',
        'Client Rate',
        'Adv. Value',
        'Extra / Design',
        'Line Total',
      ];

  const rows = (bill.entries || []).map((entry, idx) => {
    if (isElectronic) {
      const slot =
        entry.timeFrom && entry.timeTo
          ? `${formatTime12Hour(entry.timeFrom)} - ${formatTime12Hour(entry.timeTo)}${entry.isNextDay ? ' (+1d)' : ''}`
          : '—';
      return {
        raw: entry,
        cells: [
          String(idx + 1),
          `${entry.releaseOrderNumber || '—'}\n${formatDateDDMMYYYY(entry.executionDate)}`,
          `${entry.publicationOrChannelSnapshot || '—'}\n${entry.editionOrProgrammeSnapshot || ''}`.trim(),
          slot,
          entry.positionOrSpotSnapshot || entry.category || 'Spot',
          entry.duration ? `${entry.duration}s` : '—',
          `${formatPdfCurrency(entry.rate)}\n(${entry.rateBasis || 'Per 10 Sec'})`,
          formatPdfCurrency(entry.advertisementBaseValue),
          formatPdfCurrency(entry.designCharges),
          formatPdfCurrency(entry.lineValue),
        ],
        uiCells: [
          String(idx + 1),
          `${entry.releaseOrderNumber || '—'} · ${formatDateDDMMYYYY(entry.executionDate)}`,
          `${entry.publicationOrChannelSnapshot || '—'} (${entry.editionOrProgrammeSnapshot || '—'})`,
          slot,
          entry.positionOrSpotSnapshot || entry.category || 'Spot',
          entry.duration ? `${entry.duration} sec` : '—',
          `${formatCurrencyINR(entry.rate)} / ${entry.rateBasis || 'Per 10 Sec'}`,
          formatCurrencyINR(entry.advertisementBaseValue),
          formatCurrencyINR(entry.designCharges),
          formatCurrencyINR(entry.lineValue),
        ],
      };
    }

    const extraPlusDesign = Number(entry.extraCharges || 0) + Number(entry.designCharges || 0);
    return {
      raw: entry,
      cells: [
        String(idx + 1),
        `${entry.releaseOrderNumber || '—'}\n${formatDateDDMMYYYY(entry.executionDate)}`,
        `${entry.publicationOrChannelSnapshot || '—'}\n${entry.editionOrProgrammeSnapshot || ''}`.trim(),
        `${entry.positionOrSpotSnapshot || '—'}\n${entry.advertisementDescription || ''}`.trim(),
        entry.advertisementDimensions || '—',
        formatPdfCurrency(entry.rate),
        formatPdfCurrency(entry.advertisementBaseValue),
        formatPdfCurrency(extraPlusDesign),
        formatPdfCurrency(entry.lineValue),
      ],
      uiCells: [
        String(idx + 1),
        `${entry.releaseOrderNumber || '—'} · ${formatDateDDMMYYYY(entry.executionDate)}`,
        `${entry.publicationOrChannelSnapshot || '—'} (${entry.editionOrProgrammeSnapshot || '—'})`,
        `${entry.positionOrSpotSnapshot || '—'} — ${entry.advertisementDescription || ''}`,
        entry.advertisementDimensions || '—',
        formatCurrencyINR(entry.rate),
        formatCurrencyINR(entry.advertisementBaseValue),
        formatCurrencyINR(extraPlusDesign),
        formatCurrencyINR(entry.lineValue),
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
    taxLines.push({ label: 'Tax Exempt / Zero-Rated (0%)', amount: 0 });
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

  const grandTotal = Number(bill.grandTotal ?? bill.totalAmount ?? 0);

  return {
    billId: bill.id,
    billNumber: bill.billNumber,
    mediaType: bill.mediaType,
    lifecycleStatus,
    watermarkText,
    documentTitle,
    billDateLabel: formatDateDDMMYYYY(bill.billDate || bill.transactionDate),
    dueDateLabel: bill.dueDate ? formatDateDDMMYYYY(bill.dueDate) : 'On Receipt',
    companyInfo,
    clientInfo,
    columns,
    rows,
    financials: {
      advertisementBaseValue: Number(bill.advertisementBaseValue || 0),
      extraCharges: Number(bill.extraCharges || 0),
      billValue: Number(bill.billValue || 0),
      designCharges: Number(bill.designCharges || 0),
      otherCharges: Number(bill.otherCharges || 0),
      otherChargesDescription: bill.otherChargesDescription || '',
      grossAmount: Number(bill.grossAmount || 0),
      discountType: bill.discountType || 'NONE',
      discountPercentage: Number(bill.discountPercentage || 0),
      discountAmount: Number(bill.discountAmount || 0),
      taxableValue: Number(bill.taxableValue || 0),
      taxLines,
      totalTaxAmount: Number(bill.taxAmount || 0),
      roundOff: Number(bill.roundOff || 0),
      grandTotal,
      amountInWords: amountToIndianWords(grandTotal),
    },
    receivedAmount: Number(bill.receivedAmount || 0),
    outstandingAmount: Number(bill.outstandingAmount || 0),
    billDoneBy: bill.billDoneBy || bill.createdBy || '',
  };
}

function drawSingleInvoiceToDoc(doc, model, autoTable) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;

  const drawWatermarkAndFooter = (pageNo, totalPages) => {
    if (model.watermarkText) {
      doc.saveGraphicsState();
      doc.setFontSize(34);
      doc.setTextColor(220, 38, 38);
      doc.setFont('helvetica', 'bold');
      doc.text(model.watermarkText, pageWidth / 2, pageHeight / 2, {
        align: 'center',
        angle: 35,
      });
      doc.restoreGraphicsState();
    }
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Bill No: ${model.billNumber}  |  Subject to jurisdiction of branch office  |  Page ${pageNo} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  };

  // Top Header
  doc.setFillColor(15, 23, 42);
  doc.rect(marginX, 12, pageWidth - marginX * 2, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(model.companyInfo.legalName, marginX + 5, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const compMeta = [
    model.companyInfo.addressLine,
    model.companyInfo.branchName ? `Branch: ${model.companyInfo.branchName}` : '',
    model.companyInfo.gstin ? `GSTIN: ${model.companyInfo.gstin}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.text(compMeta, marginX + 5, 26.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(model.documentTitle, pageWidth - marginX - 5, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`${model.mediaType} Media`, pageWidth - marginX - 5, 26.5, { align: 'right' });

  // Client & Invoice Meta Box
  let y = 39;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(marginX, y, (pageWidth - marginX * 2) * 0.58 - 2, 34, 'FD');
  doc.rect(marginX + (pageWidth - marginX * 2) * 0.58 + 2, y, (pageWidth - marginX * 2) * 0.42 - 2, 34, 'FD');

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BILL TO', marginX + 4, y + 6);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(model.clientInfo.billingName, marginX + 4, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  const addrLines = doc.splitTextToSize(
    [
      model.clientInfo.address,
      [model.clientInfo.city, model.clientInfo.state].filter(Boolean).join(', '),
      model.clientInfo.gstin ? `GSTIN: ${model.clientInfo.gstin}` : '',
      [model.clientInfo.mobile ? `Mob: ${model.clientInfo.mobile}` : '', model.clientInfo.email || '']
        .filter(Boolean)
        .join('  |  '),
    ]
      .filter(Boolean)
      .join('\n'),
    (pageWidth - marginX * 2) * 0.58 - 10
  );
  doc.text(addrLines.slice(0, 4), marginX + 4, y + 17);

  const rx = marginX + (pageWidth - marginX * 2) * 0.58 + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('INVOICE PARTICULARS', rx, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text(`Bill No: ${model.billNumber}`, rx, y + 12.5);
  doc.text(`Bill Date: ${model.billDateLabel}`, rx, y + 18);
  doc.text(`Due Date: ${model.dueDateLabel}`, rx, y + 23.5);
  if (model.clientInfo.placeOfSupply) {
    doc.text(`Place of Supply: ${model.clientInfo.placeOfSupply}`, rx, y + 29);
  }

  // Advertisement Line Items Table with repeating headers across pages
  y += 39;
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX, bottom: 20 },
    head: [model.columns],
    body: model.rows.map((r) => r.cells),
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    columnStyles:
      model.mediaType === 'Electronic'
        ? {
            0: { cellWidth: 7 },
            7: { halign: 'right' },
            8: { halign: 'right' },
            9: { halign: 'right', fontStyle: 'bold' },
          }
        : {
            0: { cellWidth: 7 },
            5: { halign: 'right' },
            6: { halign: 'right' },
            7: { halign: 'right' },
            8: { halign: 'right', fontStyle: 'bold' },
          },
  });

  let finalY = (doc.lastAutoTable?.finalY || y + 30) + 6;
  if (finalY + 62 > pageHeight - 15) {
    doc.addPage();
    finalY = 16;
  }

  // Summary Breakdown Box (Right) & Words/Terms (Left)
  const f = model.financials;
  const summaryRows = [
    ['Advertisement Base Value', formatPdfCurrency(f.advertisementBaseValue)],
    ['Extra Charges', formatPdfCurrency(f.extraCharges)],
    ['Bill Value', formatPdfCurrency(f.billValue)],
    ['Design Charges', formatPdfCurrency(f.designCharges)],
  ];
  if (f.otherCharges > 0) {
    summaryRows.push([
      f.otherChargesDescription ? `Other Charges (${f.otherChargesDescription})` : 'Other Charges',
      formatPdfCurrency(f.otherCharges),
    ]);
  }
  summaryRows.push(['Gross Amount', formatPdfCurrency(f.grossAmount)]);
  if (f.discountAmount > 0) {
    summaryRows.push([
      `Discount${f.discountPercentage > 0 ? ` (${f.discountPercentage}%)` : ''}`,
      `-${formatPdfCurrency(f.discountAmount)}`,
    ]);
  }
  summaryRows.push(['Taxable Value', formatPdfCurrency(f.taxableValue)]);
  for (const tl of f.taxLines) {
    summaryRows.push([tl.label, formatPdfCurrency(tl.amount)]);
  }
  if (f.roundOff !== 0) {
    summaryRows.push(['Round Off', `${f.roundOff > 0 ? '+' : ''}${formatPdfCurrency(f.roundOff)}`]);
  }
  summaryRows.push(['GRAND TOTAL', formatPdfCurrency(f.grandTotal)]);

  const leftWidth = (pageWidth - marginX * 2) * 0.52;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(marginX, finalY, leftWidth, 42, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('AMOUNT IN WORDS', marginX + 4, finalY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(doc.splitTextToSize(f.amountInWords, leftWidth - 8), marginX + 4, finalY + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    [
      `Payment Terms: Due by ${model.dueDateLabel}. Please quote ${model.billNumber} on remittance.`,
      model.billDoneBy ? `Prepared By: ${model.billDoneBy}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    marginX + 4,
    finalY + 26
  );

  autoTable(doc, {
    startY: finalY,
    margin: { left: marginX + leftWidth + 4, right: marginX },
    body: summaryRows,
    theme: 'plain',
    styles: {
      fontSize: 8.2,
      cellPadding: 1.8,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { fontStyle: 'normal' },
      1: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(hook) {
      if (hook.row.index === summaryRows.length - 1) {
        hook.cell.styles.fillColor = [15, 23, 42];
        hook.cell.styles.textColor = [255, 255, 255];
        hook.cell.styles.fontStyle = 'bold';
        hook.cell.styles.fontSize = 9;
      }
    },
  });

  const signY = Math.max(finalY + 46, (doc.lastAutoTable?.finalY || finalY + 46) + 8);
  if (signY + 14 < pageHeight - 10) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`For ${model.companyInfo.legalName}`, pageWidth - marginX, signY, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('Authorized Signatory', pageWidth - marginX, signY + 9, { align: 'right' });
  }

  return drawWatermarkAndFooter;
}

export const invoiceDocumentService = {
  buildCanonicalInvoiceModel,

  async downloadInvoicePdf(bill, company = null) {
    const model = buildCanonicalInvoiceModel(bill, company);
    if (!model) throw new Error('Invoice data is unavailable.');

    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const drawOverlay = drawSingleInvoiceToDoc(doc, model, autoTable);
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i += 1) {
      doc.setPage(i);
      drawOverlay(i, totalPages);
    }

    const safeFileName = `${String(model.billNumber || 'client-bill').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    doc.save(safeFileName);
    return safeFileName;
  },

  async downloadBatchInvoicesPdf(bills = [], company = null) {
    if (!Array.isArray(bills) || bills.length === 0) {
      throw new Error('Select at least one invoice to download.');
    }
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const overlayRanges = [];

    bills.forEach((bill, idx) => {
      if (idx > 0) doc.addPage();
      const startPage = doc.getNumberOfPages();
      const model = buildCanonicalInvoiceModel(bill, company);
      const drawOverlay = drawSingleInvoiceToDoc(doc, model, autoTable);
      const endPage = doc.getNumberOfPages();
      overlayRanges.push({ startPage, endPage, drawOverlay });
    });

    const totalPages = doc.getNumberOfPages();
    for (const range of overlayRanges) {
      for (let p = range.startPage; p <= range.endPage; p += 1) {
        doc.setPage(p);
        range.drawOverlay(p - range.startPage + 1, range.endPage - range.startPage + 1, totalPages);
      }
    }

    const fileName = `Client_Bills_Batch_${bills.length}_Invoices.pdf`;
    doc.save(fileName);
    return fileName;
  },
};
