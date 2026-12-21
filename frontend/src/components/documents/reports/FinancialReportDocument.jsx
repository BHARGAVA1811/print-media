import { useEffect, useState } from 'react';
import { documentAdapterService } from '../../../services/documents/documentAdapterService';
import { CanonicalDocumentRenderer } from '../viewer/CanonicalDocumentRenderer';
import './FinancialReportDocument.css';

export function FinancialReportDocument({
  documentType = 'bank-book',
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
        documentType,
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
  }, [documentType, reportData, companyId, branchId, financialYearId, query]);

  if (!docModel) return null;

  return (
    <div className="ui-doc-tpl-fin-rep">
      <CanonicalDocumentRenderer document={docModel} settings={settings} templateId={templateId} />
    </div>
  );
}

export default FinancialReportDocument;
