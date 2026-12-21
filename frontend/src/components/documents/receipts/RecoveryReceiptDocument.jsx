import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './RecoveryReceiptDocument.css';

export function RecoveryReceiptDocument({ receipt, companyId = 'KCPL', paperSize = 'A4', settings, templateId }) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    if (!receipt) return undefined;
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: 'recovery-receipt',
        documentId: receipt.id,
        companyId: receipt.companyId || companyId,
        query: { paperSize },
        rawRecord: receipt,
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [receipt, companyId, paperSize]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-rec-rcpt">
      <CanonicalDocumentRenderer
        document={docModel}
        settings={settings}
        templateId={templateId}
        paperSize={paperSize}
      />
    </div>
  );
}

export default RecoveryReceiptDocument;
