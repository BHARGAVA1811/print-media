import { useMemo } from 'react';
import { Printer } from 'lucide-react';
import Button from '../../Button';
import { CanonicalDocumentRenderer } from './CanonicalDocumentRenderer';
import { documentService } from '../../../services/documents/documentService';
import { formatAmountInWords } from '../../../utils/documents/amountInWords';
import './TemplatePreview.css';

export function TemplatePreview({
  settings,
  sampleType = 'invoice',
  templateId = 'corporate-blue',
}) {
  const sampleDoc = useMemo(() => {
    const b = settings?.branding || {};
    const comp = {
      initials: (b.displayName || 'KC').slice(0, 2).toUpperCase(),
      name: b.displayName || 'Sample Media Agency Pvt. Ltd.',
      tradingName: b.tradingName || '',
      address: b.registeredAddress || 'Vijayawada, Andhra Pradesh',
      phone: b.phone || '+91 98480 00000',
      email: b.email || 'billing@sampleagency.demo',
      website: b.website || '',
      gstin: b.gstin || '37AABCS1234F1Z5',
      pan: b.pan || 'AABCS1234F',
      logoDataUrl: b.logoDataUrl || '',
      bankDetails: b.bankDetails || null,
    };

    const total = sampleType === 'receipt' ? 50000 : 105000;

    return {
      documentType: sampleType === 'receipt' ? 'recovery-receipt' : 'print-invoice',
      companyId: settings?.companyId || 'KCPL',
      title:
        sampleType === 'receipt'
          ? 'SAMPLE PAYMENT RECEIPT'
          : sampleType === 'voucher'
            ? 'SAMPLE BANK PAYMENT VOUCHER'
            : 'SAMPLE TAX INVOICE',
      subtitle: 'FICTIONAL DEMONSTRATION PREVIEW — NO REAL TRANSACTION RECORDED',
      disclaimer: 'SAMPLE TEMPLATE PREVIEW ONLY — Does not create or alter invoices or ledger balances.',
      documentNumber: sampleType === 'receipt' ? 'DEMO-REC-001' : 'DEMO-INV-2627-001',
      documentDate: '2026-12-03',
      status: 'Sample Preview',
      recommendedPaperSize: settings?.page?.paperSize || 'A4',
      recommendedOrientation: settings?.page?.orientation || 'portrait',
      companySnapshot: comp,
      branchLabel: 'VIJAYAWADA',
      metadata: [
        { label: 'Preview Template', value: templateId },
        { label: 'Paper & Orient', value: `${settings?.page?.paperSize || 'A4'} ${settings?.page?.orientation || 'portrait'}` },
        { label: 'Place of Supply', value: '37 - Andhra Pradesh' },
      ],
      partyDetails: {
        heading: 'Sample Client',
        name: 'Demonstration Client Enterprises Pvt. Ltd.',
        addressLines: ['M.G. Road, Labbipet, Vijayawada, AP'],
        gstin: '37AABCD9999K1Z2',
        mobile: '9848099999',
      },
      table: {
        columns: [
          { key: 'sno', label: '#' },
          { key: 'desc', label: 'Publication / Schedule Description' },
          { key: 'size', label: 'Size / Qty' },
          { key: 'amt', label: 'Taxable Value', align: 'right', isCurrency: true },
        ],
        rows: [
          {
            sno: 1,
            desc: 'Sample Newspaper Front Page Strip Insertion (Vijayawada Edition)',
            size: '10 × 4 (40 Col CM)',
            amt: sampleType === 'receipt' ? 50000 : 100000,
          },
        ],
      },
      financialSummary:
        sampleType === 'receipt'
          ? [{ label: 'Sample Amount Received', value: 50000, highlight: true }]
          : [
              { label: 'Taxable Value', value: 100000 },
              { label: 'CGST (2.5%)', value: 2500 },
              { label: 'SGST (2.5%)', value: 2500 },
              { label: 'Sample Grand Total', value: 105000, highlight: true },
            ],
      amountInWords: formatAmountInWords(total),
      notesAndTerms: String(settings?.terms?.invoiceTerms || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      bankDetails: b.bankDetails,
      signatures: {
        preparedBy: 'Preview Tester',
        authorizedSignatoryLabel: 'Authorized Signatory',
        showSignatureImage: true,
      },
    };
  }, [settings, sampleType, templateId]);

  return (
    <div className="ui-doc-tpl-preview">
      <div className="ui-doc-tpl-preview__bar ui-doc-noprint">
        <div>
          <strong>Live Template Preview (Fictional Data)</strong>
          <span>Changes appear live before saving settings.</span>
        </div>
        <Button
          size="sm"
          variant="outline"
          icon={Printer}
          onClick={() =>
            documentService.printDocument({
              paperSize: settings?.page?.paperSize || 'A4',
              orientation: settings?.page?.orientation || 'portrait',
              marginsMm: settings?.page?.marginsMm,
            })
          }
        >
          Test Print Sample
        </Button>
      </div>

      <div className="ui-doc-tpl-preview__stage">
        <CanonicalDocumentRenderer
          document={sampleDoc}
          settings={settings}
          templateId={templateId}
          paperSize={settings?.page?.paperSize || 'A4'}
          orientation={settings?.page?.orientation || 'portrait'}
          pageLabel="Sample Preview"
        />
      </div>
    </div>
  );
}

export default TemplatePreview;
