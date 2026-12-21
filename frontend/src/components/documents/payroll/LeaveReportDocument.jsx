import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './LeaveReportDocument.css';

export function LeaveReportDocument({ rows = [], companyId = 'KCPL', query = {}, settings, templateId }) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: 'leave-report',
        companyId,
        query,
        reportData: { rows },
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [rows, companyId, query]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-leave-rep">
      <CanonicalDocumentRenderer document={docModel} settings={settings} templateId={templateId} />
    </div>
  );
}

export default LeaveReportDocument;
