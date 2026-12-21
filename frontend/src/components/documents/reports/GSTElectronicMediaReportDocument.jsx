import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './GSTElectronicMediaReportDocument.css';

export function GSTElectronicMediaReportDocument({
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
        documentType: 'gst-register-electronic',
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
    <div className="ui-doc-tpl-gst-elec">
      <CanonicalDocumentRenderer
        document={docModel}
        settings={settings}
        templateId={templateId}
        orientation="landscape"
      />
    </div>
  );
}

export default GSTElectronicMediaReportDocument;
