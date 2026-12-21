import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, FileSpreadsheet } from 'lucide-react';
import Button from '../../Button';
import { documentService } from '../../../services/documents/documentService';
import { documentSettingsService } from '../../../services/documents/documentSettingsService';
import { useToast } from '../../../hooks/useToast';
import './ReportDocumentActions.css';

export function ReportDocumentActions({
  documentType,
  companyId = 'KCPL',
  branchId = 'ALL',
  financialYearId = '2026-2027',
  query = {},
  reportData = null,
}) {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [exporting, setExporting] = useState(false);
  const perms = documentSettingsService.getDocumentPermissions();

  const buildViewerUrl = () => {
    const params = new URLSearchParams();
    if (branchId) params.set('branchId', branchId);
    Object.entries(query || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
    });
    return `/documents/${documentType}/report?${params.toString()}`;
  };

  const handleExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const doc = await documentService.getDocumentData({
        documentType,
        companyId,
        branchId,
        financialYearId,
        query,
        reportData,
      });
      if (!doc.exportPayload) {
        throw new Error('Excel export payload unavailable for this report.');
      }
      const res = await documentService.exportReportExcel({
        documentType: doc.documentType,
        documentNumber: doc.documentNumber,
        title: doc.title,
        subtitle: doc.subtitle,
        fromDate: query.fromDate,
        toDate: query.toDate,
        ...doc.exportPayload,
      });
      addToast({
        title: 'Excel Exported',
        message: `${res.fileName} (${res.rowCount} rows) downloaded.`,
        type: 'success',
      });
    } catch (err) {
      addToast({ title: 'Excel Export Failed', message: err.message, type: 'error' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="ui-doc-rep-acts">
      {perms.canExportReports && (
        <Button
          size="sm"
          variant="outline"
          icon={FileSpreadsheet}
          loading={exporting}
          onClick={handleExcel}
        >
          Export Excel (.xlsx)
        </Button>
      )}
      {perms.canViewDocuments && (
        <Button
          size="sm"
          variant="primary"
          icon={Eye}
          onClick={() => navigate(buildViewerUrl())}
        >
          Document Viewer
        </Button>
      )}
    </div>
  );
}

export default ReportDocumentActions;
