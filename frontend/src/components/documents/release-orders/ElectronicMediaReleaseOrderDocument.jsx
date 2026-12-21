import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './ElectronicMediaReleaseOrderDocument.css';

export function ElectronicMediaReleaseOrderDocument({ ro, companyId = 'KCPL', audience = 'publisher', settings, templateId }) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    if (!ro) return undefined;
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: 'electronic-ro',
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
    <div className="ui-doc-tpl-elec-ro">
      <CanonicalDocumentRenderer document={docModel} settings={settings} templateId={templateId} />
    </div>
  );
}

export default ElectronicMediaReleaseOrderDocument;
