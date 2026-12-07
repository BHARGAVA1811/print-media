import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatAmountInWords } from '../src/utils/documents/amountInWords.js';
import {
  buildDocumentFileName,
  sanitizeFileNameSegment,
} from '../src/utils/documents/documentFileNameUtils.js';
import {
  buildCsvContent,
  sanitizeCsvCell,
} from '../src/utils/documents/csvExportUtils.js';
import { buildXlsxBytes } from '../src/utils/documents/excelExportUtils.js';
import {
  cleanDocText,
  formatPdfCurrency,
  maskAccountNumber,
} from '../src/utils/documents/documentFormattingUtils.js';
import {
  validateBrandingImageFile,
  validateNormalizedDocument,
  validateSafeImageDataUrl,
} from '../src/utils/documents/documentValidationUtils.js';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

describe('Phase 12 Canonical Document Formatting, Export, Security & Scaling', () => {
  it('converts rupees, paise, zero, and Credit Note adjustments into Indian currency words', () => {
    assert.equal(formatAmountInWords(0), 'Indian Rupees Zero Only');
    assert.match(formatAmountInWords(125000.5), /One Lakh Twenty Five Thousand.*Fifty Paise/i);
    assert.match(
      formatAmountInWords(-10000, { isCreditNote: true }),
      /Credit Note Adjustment: Minus Rupees Ten Thousand/i
    );
  });

  it('builds dynamic sanitized document file names without altering numbers', () => {
    assert.equal(
      buildDocumentFileName({ documentType: 'print-invoice', documentNumber: 'GST/BHM-2627/001' }),
      'Invoice_GST-BHM-2627-001.pdf'
    );
    assert.equal(
      buildDocumentFileName({ documentType: 'print-ro', documentNumber: 'RO-00125' }),
      'ReleaseOrder_RO-00125.pdf'
    );
    assert.equal(
      buildDocumentFileName({
        documentType: 'bank-book',
        fromDate: '2026-12-01',
        toDate: '2026-12-31',
        extension: 'xlsx',
      }),
      'BankBook_2026-12-01_to_2026-12-31.xlsx'
    );
    assert.equal(sanitizeFileNameSegment('bad<>:"/\\|?*name'), 'bad-name');
  });

  it('prevents CSV formula injection while preserving numbers and leading-zero codes', () => {
    assert.equal(sanitizeCsvCell('=CMD("calc")'), "'=CMD(\"calc\")");
    assert.equal(sanitizeCsvCell('+1234'), "'+1234");
    assert.equal(sanitizeCsvCell(-450.25, { isNumeric: true }), '-450.25');

    const csv = buildCsvContent(
      ['Code', 'FormulaAttempt', 'Amount'],
      [['00125', '=1+1', 1250.5]],
      new Set([2])
    );
    assert.match(csv, /"00125"/);
    assert.match(csv, /"'=1\+1"/);
    assert.match(csv, /"1250\.5"/);
  });

  it('generates genuine OOXML .xlsx zip workbooks cleanly including 500-row datasets', () => {
    const rows500 = Array.from({ length: 500 }, (_, i) => [
      `INV-${String(i + 1).padStart(4, '0')}`,
      '=SUM(A1:A2)',
      (i + 1) * 100.25,
    ]);

    const bytes = buildXlsxBytes({
      sheetName: 'Large Report',
      title: '500 Row Scalability Test',
      headers: ['Invoice #', 'Note', 'Amount'],
      rows: rows500,
      numericColumns: [2],
      totalsRow: ['TOTAL', '', 12562625],
    });

    // Verify PKZIP local file header magic bytes 0x50 0x4B 0x03 0x04
    assert.equal(bytes[0], 0x50);
    assert.equal(bytes[1], 0x4b);
    assert.equal(bytes[2], 0x03);
    assert.equal(bytes[3], 0x04);

    const decoded = new TextDecoder().decode(bytes);
    assert.match(decoded, /xl\/worksheets\/sheet1\.xml/);
    assert.match(decoded, /INV-0500/);
    assert.match(decoded, /&apos;=SUM\(A1:A2\)/);
    assert.match(decoded, /<c r="C503" t="n"/);
  });

  it('rejects SVG/executable uploads and validates normalized documents strictly', () => {
    assert.equal(
      validateBrandingImageFile({ name: 'logo.svg', type: 'image/svg+xml', size: 1024 }).valid,
      false
    );
    assert.equal(
      validateBrandingImageFile({ name: 'payload.exe', type: 'application/octet-stream', size: 1024 }).valid,
      false
    );
    assert.equal(
      validateBrandingImageFile({ name: 'logo.png', type: 'image/png', size: 900 * 1024 }).valid,
      false
    );
    assert.equal(
      validateBrandingImageFile({ name: 'logo.png', type: 'image/png', size: 42 * 1024 }).valid,
      true
    );

    assert.equal(validateSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
    assert.equal(validateSafeImageDataUrl('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');

    assert.equal(validateNormalizedDocument({ documentType: 'fake-doc', title: 'X', documentNumber: '1' }).valid, false);
    assert.equal(validateNormalizedDocument({ documentType: 'print-invoice', title: 'TAX INVOICE', documentNumber: 'INV-1' }).valid, true);
  });

  it('sanitizes nulls, masks account numbers, formats PDF INR currency, and generates multi-page 500-row vector PDFs', () => {
    assert.equal(cleanDocText(null, ''), '');
    assert.equal(cleanDocText('undefined', '—'), '—');
    assert.equal(formatPdfCurrency(125000.5), 'Rs. 1,25,000.50');
    assert.equal(maskAccountNumber('642891002314'), '********2314');

    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const rows500 = Array.from({ length: 500 }, (_, i) => [
      String(i + 1),
      `Long Publication & Edition Advertisement Description Row #${i + 1}`,
      formatPdfCurrency(1500 + i),
    ]);
    autoTable(doc, {
      head: [['#', 'Particulars', 'Amount']],
      body: rows500,
    });
    const pageCount = doc.internal.getNumberOfPages();
    assert.ok(pageCount > 5, `Expected multi-page pagination for 500 rows, got ${pageCount}`);
    const out = new Uint8Array(doc.output('arraybuffer'));
    const header = new TextDecoder().decode(out.slice(0, 8));
    assert.match(header, /^%PDF-1\./);
  });
});
