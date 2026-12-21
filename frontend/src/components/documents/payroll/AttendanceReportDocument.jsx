import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './AttendanceReportDocument.css';

export function AttendanceReportDocument({ reportData, companyId = 'KCPL', query = {}, settings, templateId }) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: 'attendance-report',
        companyId,
        query,
        reportData,
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [reportData, companyId, query]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-att-rep">
      <CanonicalDocumentRenderer document={docModel} settings={settings} templateId={templateId} />
    </div>
  );
}

export default AttendanceReportDocument;
