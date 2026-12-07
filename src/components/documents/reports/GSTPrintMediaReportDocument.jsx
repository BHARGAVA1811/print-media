import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './GSTPrintMediaReportDocument.css';

export function GSTPrintMediaReportDocument({
  reportData = null,
  companyId = 'KCPL',
  branchId = 'ALL',
  financialYearId = '2026-2027',
  query = {},
  settings,
  templateId,
}) {
  const [docModel, setDocModel] = useState(null);

  useEffect(() => {
    let active = true;
    documentAdapterService
      .normalizeDocument({
        documentType: 'gst-register-print',
        companyId,
        branchId,
        financialYearId,
        query,
        reportData,
      })
      .then((res) => {
        if (active) setDocModel(res);
      });
    return () => {
      active = false;
    };
  }, [reportData, companyId, branchId, financialYearId, query]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-gst-print">
      <CanonicalDocumentRenderer
        document={docModel}
        settings={settings}
        templateId={templateId}
        orientation="landscape"
      />
    </div>
  );
}

export default GSTPrintMediaReportDocument;
