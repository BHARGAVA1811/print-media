import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { triggerCsvDownload } from './clientBillReportService';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { buildGstRegisterDataset } from '../utils/gstReportUtils';
import { normalizeSpreadsheetCell } from '../utils/accountingCalculationUtils';
import { getFYDateBounds } from '../utils/accountingDateUtils';

export const gstRegisterService = {
  async getPrintMediaGSTRegister(filters = {}) {
    return this._getRegister('Print', filters);
  },

  async getElectronicMediaGSTRegister(filters = {}) {
    return this._getRegister('Electronic', filters);
  },

  async _getRegister(mediaType, filters = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get(`/accounts/registers/gst-${mediaType.toLowerCase()}`, {
        params: filters,
      });
    }

    const db = mockDataService.getDatabase();
    const bounds = getFYDateBounds(filters.financialYearId || '2026-2027');
    const result = buildGstRegisterDataset({
      clientBills: db.clientBills || [],
      creditAdjustments: db.creditAdjustments || [],
      accounts: db.accounts || [],
      states: db.states || [],
      mediaType,
      companyId: filters.companyId || '',
      financialYearId: filters.financialYearId || '',
      branchId: filters.branchId || 'ALL',
      stateId: filters.stateId || 'ALL',
      clientId: filters.clientId || '',
      gstinQuery: filters.gstinQuery || '',
      documentType: filters.documentType || 'ALL',
      registrationType: filters.registrationType || 'ALL',
      invoiceStatus: filters.invoiceStatus || 'Issued',
      fromDate: filters.fromDate || bounds.startDate,
      toDate: filters.toDate || bounds.endDate,
    });

    return mockDelay(
      {
        mediaType,
        fromDate: filters.fromDate || bounds.startDate,
        toDate: filters.toDate || bounds.endDate,
        ...result,
      },
      45
    );
  },

  exportCsv(data, mediaType = 'Print') {
    triggerCsvDownload(
      `gst-register-${mediaType.toLowerCase()}-${data.fromDate || 'report'}.csv`,
      [
        'Invoice No',
        'Date',
        'Doc Type',
        'Client Name',
        'GSTIN',
        'Place of Supply',
        'Branch',
        mediaType === 'Electronic' ? 'Channel Ref' : 'Publication Ref',
        'HSN/SAC',
        'Taxable Value',
        'GST Rate',
        'CGST',
        'SGST',
        'IGST',
        'Cess',
        'Total GST',
        'Invoice Total',
        'Status',
      ],
      (data.rows || []).map((r) => [
        normalizeSpreadsheetCell(r.billNumber),
        formatDateDDMMYYYY(r.billDate),
        r.documentType,
        normalizeSpreadsheetCell(r.clientName),
        normalizeSpreadsheetCell(r.gstin),
        normalizeSpreadsheetCell(r.placeOfSupply),
        normalizeSpreadsheetCell(r.branchId),
        normalizeSpreadsheetCell(r.mediaReference),
        normalizeSpreadsheetCell(r.hsnSac),
        r.taxableValue.toFixed(2),
        normalizeSpreadsheetCell(r.gstRate),
        r.cgstAmount.toFixed(2),
        r.sgstAmount.toFixed(2),
        r.igstAmount.toFixed(2),
        r.cessAmount.toFixed(2),
        r.totalGst.toFixed(2),
        r.invoiceTotal.toFixed(2),
        r.status,
      ])
    );
  },

  async downloadPdf(company, data, mediaType = 'Print') {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — GST Register (${mediaType} Media)`, 28, 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Period: ${formatDateDDMMYYYY(data.fromDate)} to ${formatDateDDMMYYYY(data.toDate)}  |  Taxable: Rs. ${data.summary.taxableValue.toFixed(2)}  |  Total GST: Rs. ${data.summary.totalGst.toFixed(2)}  |  Total: Rs. ${data.summary.invoiceTotal.toFixed(2)}`,
      28,
      44
    );

    autoTable(doc, {
      startY: 58,
      head: [[
        'Invoice #',
        'Date',
        'Client Name',
        'GSTIN',
        'POS',
        'HSN/SAC',
        'Taxable',
        'Rate',
        'CGST',
        'SGST',
        'IGST',
        'Total',
      ]],
      body: (data.rows || []).map((r) => [
        r.billNumber,
        formatDateDDMMYYYY(r.billDate),
        r.clientName,
        r.gstin,
        r.placeOfSupply,
        r.hsnSac,
        r.taxableValue.toFixed(2),
        r.gstRate,
        r.cgstAmount.toFixed(2),
        r.sgstAmount.toFixed(2),
        r.igstAmount.toFixed(2),
        r.invoiceTotal.toFixed(2),
      ]),
      styles: { fontSize: 7.5, cellPadding: 3.5 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 28, right: 28 },
    });
    doc.save(`gst-register-${mediaType.toLowerCase()}-${data.fromDate}.pdf`);
  },
};
