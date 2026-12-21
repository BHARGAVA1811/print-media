import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './PrintMediaReleaseOrderDocument.css';

export function PrintMediaReleaseOrderDocument({ ro, companyId = 'KCPL', audience = 'publisher', settings, templateId }) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    if (!ro) return undefined;
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: 'print-ro',
        documentId: ro.id,
        companyId: ro.companyId || companyId,
        query: { audience },
        rawRecord: ro,
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [ro, companyId, audience]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-print-ro">
      <CanonicalDocumentRenderer document={docModel} settings={settings} templateId={templateId} />
    </div>
  );
}

export default PrintMediaReleaseOrderDocument;
