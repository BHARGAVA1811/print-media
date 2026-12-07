import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './VoucherDocument.css';

function mapVoucherDocType(voucherType = '') {
  if (voucherType === 'Bank Deposit') return 'bank-deposit';
  if (voucherType === 'Cash Payment') return 'cash-payment';
  if (voucherType === 'Bank Payment') return 'bank-payment';
  return 'cash-receipt';
}

export function VoucherTemplateDocument({
  voucher,
  companyId = 'KCPL',
  showInternalJE = false,
  paperSize = 'A4',
  settings,
  templateId,
}) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    if (!voucher) return undefined;
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: mapVoucherDocType(voucher.voucherType),
        documentId: voucher.id,
        companyId: voucher.companyId || companyId,
        query: { showInternalJE: showInternalJE ? '1' : '0', paperSize },
        rawRecord: voucher,
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [voucher, companyId, showInternalJE, paperSize]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-voucher">
      <CanonicalDocumentRenderer
        document={docModel}
        settings={settings}
        templateId={templateId}
        paperSize={paperSize}
      />
    </div>
  );
}

export default VoucherTemplateDocument;
