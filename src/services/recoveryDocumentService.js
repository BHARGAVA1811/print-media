import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { RECOVERY_AGEING_BUCKETS } from '../utils/recoveryCalculationUtils';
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
 * Single canonical Outstanding Statement view-model consumed identically by:
 * - OutstandingStatementDocument.jsx (Preview + A4 Print)
 * - downloadOutstandingStatementPdf (jsPDF + autoTable)
 */
export function buildCanonicalStatementModel({
  company = null,
  branchId = 'ALL',
  asOnDate = '',
  client = null,
  reportMode = 'invoice', // 'invoice' | 'client'
  invoiceRows = [],
  clientRows = [],
  summary = {},
  ageingSummary = null,
  populationLabel = '',
}) {
  const companyInfo = {
    initials: company?.initials || 'KC',
    name: company?.name || 'Advertising Agency',
    address: company?.location || '',
    gstin: company?.gstin || '',
  };

  const clientInfo = client
    ? {
        name: client.name || '',
        code: client.code || '',
        address: client.address || [client.address1, client.address2, client.cityName, client.stateName].filter(Boolean).join(', '),
        gstin: client.gstin || '',
        mobile: client.mobile || client.phone || '',
        email: client.email || '',
      }
    : null;

  const isClientSummary = reportMode === 'client';

  const columns = isClientSummary
    ? [
        '#',
        'Client Code & Name',
        'Branch',
        'Billed Amt',
        'Received Amt',
        'Credits',
        'Outstanding',
        'Not Due',
        '1-30d',
        '31-60d',
        '61-90d',
        '90+d',
        'Overdue',
      ]
    : [
        '#',
        'Invoice No.',
        'Invoice Date',
        'Due Date',
        ...(clientInfo ? [] : ['Client Name']),
        'Media',
        'Branch',
        'Invoice Amt',
        'Received',
        'Credits',
        'Outstanding',
        'Overdue Days',
      ];

  const rows = isClientSummary
    ? (clientRows || []).map((c, idx) => ({
        id: c.clientId,
        pdfCells: [
          String(idx + 1),
          `${c.clientCode} - ${c.clientName}`,
          c.branchId,
          formatPdfCurrency(c.totalBilled),
          formatPdfCurrency(c.totalReceived),
          formatPdfCurrency(c.totalCreditAdjustments),
          formatPdfCurrency(c.outstandingAmount),
          formatPdfCurrency(c.buckets?.not_due),
          formatPdfCurrency(c.buckets?.['1_30']),
          formatPdfCurrency(c.buckets?.['31_60']),
          formatPdfCurrency(c.buckets?.['61_90']),
          formatPdfCurrency(c.buckets?.above_90),
          formatPdfCurrency(c.overdueAmount),
        ],
        uiCells: [
          String(idx + 1),
          `${c.clientCode} · ${c.clientName}`,
          c.branchId,
          formatCurrencyINR(c.totalBilled),
          formatCurrencyINR(c.totalReceived),
          formatCurrencyINR(c.totalCreditAdjustments),
          formatCurrencyINR(c.outstandingAmount),
          formatCurrencyINR(c.buckets?.not_due),
          formatCurrencyINR(c.buckets?.['1_30']),
          formatCurrencyINR(c.buckets?.['31_60']),
          formatCurrencyINR(c.buckets?.['61_90']),
          formatCurrencyINR(c.buckets?.above_90),
          formatCurrencyINR(c.overdueAmount),
        ],
      }))
    : (invoiceRows || []).map((inv, idx) => ({
        id: inv.id,
        pdfCells: [
          String(idx + 1),
          inv.billNumber,
          formatDateDDMMYYYY(inv.billDate),
          inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available',
          ...(clientInfo ? [] : [inv.clientName]),
          inv.mediaType,
          inv.branchId,
          formatPdfCurrency(inv.invoiceAmount),
          formatPdfCurrency(inv.receivedAmount),
          formatPdfCurrency(inv.creditAdjustments),
          formatPdfCurrency(inv.outstandingAmount),
          inv.dueDate ? (inv.isOverdue ? `${inv.overdueDays}d Overdue` : 'Not Due') : 'No Due Date',
        ],
        uiCells: [
          String(idx + 1),
          inv.billNumber,
          formatDateDDMMYYYY(inv.billDate),
          inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available',
          ...(clientInfo ? [] : [inv.clientName]),
          inv.mediaType,
          inv.branchId,
          formatCurrencyINR(inv.invoiceAmount),
          formatCurrencyINR(inv.receivedAmount),
          formatCurrencyINR(inv.creditAdjustments),
          formatCurrencyINR(inv.outstandingAmount),
          inv.dueDate ? (inv.isOverdue ? `${inv.overdueDays} d` : 'Current') : 'N/A',
        ],
      }));

  return {
    title: 'CLIENT RECEIVABLES OUTSTANDING STATEMENT',
    subtitle: 'Outstanding Balance Statement — Not a Tax Invoice or Payment Receipt',
    asOnDateLabel: formatDateDDMMYYYY(asOnDate),
    branchLabel:
      branchId === 'ALL'
        ? 'All Authorized Branches'
        : branchService.resolveBranchLabel(branchId, company?.id || ''),
    populationLabel: populationLabel || 'Active Issued Client Invoices',
    reportMode,
    companyInfo,
    clientInfo,
    columns,
    rows,
    summary: {
      totalBilled: Number(summary.totalBilled || 0),
      totalReceived: Number(summary.totalReceived || 0),
      totalCreditAdjustments: Number(summary.totalCreditAdjustments || 0),
      totalOutstanding: Number(summary.totalOutstanding || 0),
      totalOverdue: Number(summary.totalOverdue || 0),
      totalUnappliedAdvance: Number(summary.totalUnappliedAdvance || 0),
      outstandingClientsCount: Number(summary.outstandingClientsCount || 0),
    },
    ageingBuckets: ageingSummary?.buckets || [],
    generatedAtLabel: formatDateDDMMYYYY(new Date().toISOString().slice(0, 10)),
  };
}

export async function downloadOutstandingStatementPdf(model, filename = '') {
  if (!model) return;
  const { jsPDF, autoTable } = await loadPdfEngine();
  const isWide = model.reportMode === 'client' || model.columns.length >= 11;
  const doc = new jsPDF({
    orientation: isWide ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(model.companyInfo.name, 32, 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    [model.companyInfo.address, model.companyInfo.gstin ? `GSTIN: ${model.companyInfo.gstin}` : '']
      .filter(Boolean)
      .join('  |  '),
    32,
    43
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(model.title, pageW - 32, 26, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`As On: ${model.asOnDateLabel}  |  Branch: ${model.branchLabel}`, pageW - 32, 43, {
    align: 'right',
  });

  let startY = 82;
  doc.setTextColor(15, 23, 42);
  if (model.clientInfo) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Client: ${model.clientInfo.name} (${model.clientInfo.code})`, 32, startY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const meta = [model.clientInfo.address, model.clientInfo.gstin ? `GSTIN: ${model.clientInfo.gstin}` : '', model.clientInfo.mobile ? `Mob: ${model.clientInfo.mobile}` : '']
      .filter(Boolean)
      .join('  |  ');
    if (meta) doc.text(meta, 32, startY + 14);
    startY += 32;
  }

  // Summary strip
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Scope: ${model.populationLabel}   |   Billed: ${formatPdfCurrency(model.summary.totalBilled)}   |   Received: ${formatPdfCurrency(
      model.summary.totalReceived
    )}   |   Outstanding: ${formatPdfCurrency(model.summary.totalOutstanding)}   |   Overdue: ${formatPdfCurrency(
      model.summary.totalOverdue
    )}`,
    32,
    startY
  );
  startY += 14;

  autoTable(doc, {
    startY,
    head: [model.columns],
    body: model.rows.map((r) => r.pdfCells),
    styles: {
      fontSize: 7.5,
      cellPadding: 4,
      textColor: [15, 23, 42],
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    margin: { left: 32, right: 32, bottom: 50 },
    didDrawPage: () => {
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${model.subtitle}  |  Generated: ${model.generatedAtLabel}`,
        32,
        pageH - 22
      );
      doc.text(
        `Page ${doc.internal.getNumberOfPages()}`,
        pageW - 32,
        pageH - 22,
        { align: 'right' }
      );
    },
  });

  if (model.ageingBuckets?.length > 0) {
    const finalY = (doc.lastAutoTable?.finalY || startY) + 18;
    if (finalY + 70 < pageH - 40) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text('Ageing Summary Breakdown', 32, finalY);
      autoTable(doc, {
        startY: finalY + 6,
        head: [['Bucket', 'Invoices', 'Share %', 'Outstanding Amount']],
        body: model.ageingBuckets.map((b) => [
          b.label,
          String(b.invoiceCount || 0),
          `${b.percentage || 0}%`,
          formatPdfCurrency(b.amount),
        ]),
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
        margin: { left: 32, right: 32 },
        tableWidth: 360,
      });
    }
  }

  doc.save(filename || `outstanding-statement-${model.asOnDateLabel.replace(/\//g, '-')}.pdf`);
}

export async function downloadAgeingReportPdf({
  company,
  asOnDate,
  ageingBasis = 'Due Date',
  branchId = 'ALL',
  clientRows = [],
  totals = {},
}) {
  const { jsPDF, autoTable } = await loadPdfEngine();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 58, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`${company?.name || 'Advertising Agency'} — Invoice Ageing Report`, 32, 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `As On: ${formatDateDDMMYYYY(asOnDate)}  |  Basis: ${ageingBasis}  |  Branch: ${
      branchId === 'ALL'
        ? 'All Authorized Branches'
        : branchService.resolveBranchLabel(branchId, company?.id || '')
    }`,
    32,
    43
  );

  const head = [
    [
      'Client Code',
      'Client Name',
      'Branch',
      ...RECOVERY_AGEING_BUCKETS.map((b) => b.shortLabel),
      'Total Outstanding',
      'Total Overdue',
    ],
  ];

  const body = clientRows.map((c) => [
    c.clientCode,
    c.clientName,
    c.branchId,
    formatPdfCurrency(c.buckets?.not_due),
    formatPdfCurrency(c.buckets?.['1_30']),
    formatPdfCurrency(c.buckets?.['31_60']),
    formatPdfCurrency(c.buckets?.['61_90']),
    formatPdfCurrency(c.buckets?.above_90),
    formatPdfCurrency(c.buckets?.unknown),
    formatPdfCurrency(c.outstandingAmount),
    formatPdfCurrency(c.overdueAmount),
  ]);

  body.push([
    '',
    'GRAND TOTAL',
    `${clientRows.length} Clients`,
    formatPdfCurrency(totals.buckets?.not_due || 0),
    formatPdfCurrency(totals.buckets?.['1_30'] || 0),
    formatPdfCurrency(totals.buckets?.['31_60'] || 0),
    formatPdfCurrency(totals.buckets?.['61_90'] || 0),
    formatPdfCurrency(totals.buckets?.above_90 || 0),
    formatPdfCurrency(totals.buckets?.unknown || 0),
    formatPdfCurrency(totals.totalOutstanding || 0),
    formatPdfCurrency(totals.totalOverdue || 0),
  ]);

  autoTable(doc, {
    startY: 74,
    head,
    body,
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold' },
    margin: { left: 28, right: 28, bottom: 44 },
    didDrawPage: () => {
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Invoice Ageing Report (Not a Tax Invoice)', 28, pageH - 20);
      doc.text(`Page ${doc.internal.getNumberOfPages()}`, pageW - 28, pageH - 20, { align: 'right' });
    },
  });

  doc.save(`invoice-ageing-report-${asOnDate}.pdf`);
}
