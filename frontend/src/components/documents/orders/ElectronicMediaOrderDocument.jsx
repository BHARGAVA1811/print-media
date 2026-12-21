import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './ElectronicMediaOrderDocument.css';

export function ElectronicMediaOrderDocument({ order, companyId = 'KCPL', audience = 'client', settings, templateId }) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    if (!order) return undefined;
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: 'electronic-order',
        documentId: order.id,
        companyId: order.companyId || companyId,
        query: { audience },
        rawRecord: order,
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [order, companyId, audience]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-elec-ord">
      <CanonicalDocumentRenderer document={docModel} settings={settings} templateId={templateId} />
    </div>
  );
}

export default ElectronicMediaOrderDocument;
