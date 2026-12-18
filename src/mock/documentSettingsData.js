/**
 * Phase 12 Seed Document Templates, Branding & Print Preferences per Company.
 * Non-destructively seeded via mockDataService without duplicating invoice/order/ledger records.
 */

import { MOCK_COMPANIES } from './companies';

export const TEMPLATE_CATALOG = [
  {
    id: 'corporate-blue',
    name: 'Corporate Blue',
    description: 'Navy blue headings, clean white paper, crisp blue table headers & strong totals. Ideal for client invoices & release orders.',
    accentColor: '#1d4ed8',
    secondaryColor: '#0f2942',
  },
  {
    id: 'minimal-monochrome',
    name: 'Minimal Monochrome',
    description: 'High-contrast black & white typography with thin ink-saving borders. Ideal for accounting vouchers & financial books.',
    accentColor: '#111827',
    secondaryColor: '#374151',
  },
  {
    id: 'modern-accent',
    name: 'Modern Accent',
    description: 'White paper with configurable primary/secondary brand accent & subtle summary cards. Ideal for receipts & commercial orders.',
    accentColor: '#0284c7',
    secondaryColor: '#0f172a',
  },
];

export function buildDefaultCompanyDocumentSettings(company = {}) {
  const companyId = company.id || 'KCPL';
  return {
    id: `DOCSET-${companyId}`,
    companyId,
    branding: {
      displayName: company.name || 'Agency Entity',
      tradingName: company.shortName || '',
      registeredAddress: company.address || company.location || '',
      phone: company.mobile || company.phone || '',
      email: company.email || '',
      website: company.website || '',
      gstin: company.gstin || '',
      pan: company.pan || (company.gstin ? String(company.gstin).slice(2, 12) : ''),
      primaryColor: '#1d4ed8',
      secondaryColor: '#0f2942',
      logoDataUrl: company.logoDataUrl || '',
      signatureDataUrl: '',
      bankDetails: {
        bankName: '',
        accountName: company.name || '',
        accountNumber: '',
        ifsc: '',
        branch: company.defaultBranch || '',
      },
    },
    templates: {
      invoice: 'corporate-blue',
      releaseOrder: 'corporate-blue',
      orderForm: 'modern-accent',
      supplierBill: 'corporate-blue',
      receipt: 'modern-accent',
      voucher: 'minimal-monochrome',
      payroll: 'corporate-blue',
      report: 'minimal-monochrome',
    },
    page: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginsMm: {
        top: 12,
        right: 12,
        bottom: 12,
        left: 12,
      },
    },
    headerFooter: {
      showLogo: true,
      showCompanyAddress: true,
      showContactDetails: true,
      showFooterMessage: true,
      footerMessage: 'This is a system-generated ERP document. Thank you for your business.',
      showPageNumbers: true,
      showAuthorizedSignatory: true,
    },
    terms: {
      invoiceTerms:
        '1. Payment is due within agreed credit days from Bill Date.\n2. Subject to local jurisdiction only.\n3. Discrepancies, if any, must be notified within 7 days of receipt.',
      releaseOrderTerms:
        '1. Please publish/telecast strictly as per approved schedule & dimensions.\n2. Submit tear sheet / broadcast certificate along with vendor invoice.',
      receiptNotes:
        'Payment received subject to realization of Cheque / RTGS / NEFT clearance.',
      voucherNotes:
        'Internal accounting voucher recorded under double-entry bookkeeping.',
    },
    updatedBy: 'system',
    updatedAt: '2026-04-01T00:00:00.000Z',
  };
}

export const SEED_DOCUMENT_SETTINGS = MOCK_COMPANIES.map((c) => buildDefaultCompanyDocumentSettings(c));
