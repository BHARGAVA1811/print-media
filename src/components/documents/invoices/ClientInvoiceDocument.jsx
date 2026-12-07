import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './ClientInvoiceDocument.css';

export function ClientInvoiceDocument({ bill, companyId = 'KCPL', settings, templateId }) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    if (!bill) return undefined;
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: bill.mediaType === 'Electronic' ? 'electronic-invoice' : 'print-invoice',
        documentId: bill.id,
        companyId: bill.companyId || companyId,
        rawRecord: bill,
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [bill, companyId]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-client-inv">
      <CanonicalDocumentRenderer
        document={docModel}
        settings={settings}
        templateId={templateId}
      />
    </div>
  );
}

export default ClientInvoiceDocument;
