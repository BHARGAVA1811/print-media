import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Printer,
  Settings,
} from 'lucide-react';
import Button from '../../Button';
import { DocumentToolbar } from './DocumentToolbar';
import { CanonicalDocumentRenderer } from './CanonicalDocumentRenderer';
import { documentService } from '../../../services/documents/documentService';
import { documentSettingsService } from '../../../services/documents/documentSettingsService';
import { useToast } from '../../../hooks/useToast';
import './DocumentViewer.css';

const ZOOM_STEPS = [50, 75, 90, 100, 115, 125, 150];

export function DocumentViewer({
  document: docModel = null,
  settings: initialSettings = null,
  initialTemplateId = '',
  loading = false,
  error = '',
  onClose,
  extraHeaderControls = null,
  customRenderer = null,
}) {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const canvasRef = useRef(null);

  const perms = documentSettingsService.getDocumentPermissions();
  const [settings, setSettings] = useState(
    () => initialSettings || documentSettingsService.getDocumentSettingsSync(docModel?.companyId)
  );
  const [templateId, setTemplateId] = useState(
    () =>
      initialTemplateId ||
      documentSettingsService.resolveTemplateId(docModel?.documentType, docModel?.companyId)
  );
  const [paperSize, setPaperSize] = useState(
    () => docModel?.recommendedPaperSize || settings.page?.paperSize || 'A4'
  );
  const [orientation, setOrientation] = useState(
    () => docModel?.recommendedOrientation || settings.page?.orientation || 'portrait'
  );

  const [zoom, setZoom] = useState(100);
  const [fitMode, setFitMode] = useState('custom');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [busyAction, setBusyAction] = useState('');

  useEffect(() => {
    const onSettingsUpdate = (ev) => {
      if (ev.detail && (!docModel?.companyId || ev.detail.companyId === docModel.companyId)) {
        setSettings(ev.detail);
      }
    };
    window.addEventListener('doc-settings-changed', onSettingsUpdate);
    return () => window.removeEventListener('doc-settings-changed', onSettingsUpdate);
  }, [docModel?.companyId]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !docModel) return undefined;
    const rafId = window.requestAnimationFrame(() => {
      const sheetEl = el.querySelector('#doc-printable-root');
      if (!sheetEl) return;
      const estPagePx = paperSize === 'A5' ? 790 : 1122;
      const count = Math.max(1, Math.round(sheetEl.scrollHeight / estPagePx));
      setTotalPages(count);
      setCurrentPage(1);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [docModel, paperSize, orientation, templateId]);

  const handlePrint = () => {
    try {
      documentService.printDocument({
        paperSize,
        orientation,
        marginsMm: settings.page?.marginsMm,
      });
    } catch (err) {
      addToast({ title: 'Print Blocked', message: err.message, type: 'error' });
    }
  };

  const handleDownloadPdf = async () => {
    if (!docModel || busyAction) return;
    setBusyAction('pdf');
    try {
      const res = await documentService.downloadDocumentPDF(docModel, {
        settings,
        templateId,
        paperSize,
        orientation,
      });
      addToast({
        title: 'PDF Downloaded',
        message: `${res.fileName} (${res.pageCount} page${res.pageCount > 1 ? 's' : ''}) generated cleanly.`,
        type: 'success',
      });
    } catch (err) {
      addToast({ title: 'PDF Generation Failed', message: err.message, type: 'error' });
    } finally {
      setBusyAction('');
    }
  };

  const handleExport = async (kind) => {
    if (!docModel?.exportPayload || busyAction) return;
    setBusyAction(kind);
    try {
      const payload = {
        documentType: docModel.documentType,
        documentNumber: docModel.documentNumber,
        title: docModel.title,
        subtitle: docModel.subtitle,
        ...docModel.exportPayload,
      };
      const res =
        kind === 'excel'
          ? await documentService.exportReportExcel(payload)
          : await documentService.exportReportCSV(payload);
      addToast({
        title: kind === 'excel' ? 'Excel Exported' : 'CSV Exported',
        message: `${res.fileName} (${res.rowCount} rows) downloaded cleanly.`,
        type: 'success',
      });
    } catch (err) {
      addToast({ title: 'Export Failed', message: err.message, type: 'error' });
    } finally {
      setBusyAction('');
    }
  };

  const scrollToEstimatedPage = (targetPage) => {
    const el = canvasRef.current;
    if (!el) return;
    const clamped = Math.max(1, Math.min(totalPages, targetPage));
    setCurrentPage(clamped);
    const ratio = totalPages > 1 ? (clamped - 1) / (totalPages - 1) : 0;
    el.scrollTo({ top: ratio * Math.max(0, el.scrollHeight - el.clientHeight), behavior: 'smooth' });
  };

  const zoomClass =
    fitMode === 'fit-width'
      ? 'ui-doc-viewer__stage--fit-width'
      : fitMode === 'fit-page'
        ? 'ui-doc-viewer__stage--fit-page'
        : `ui-doc-viewer__stage--z${zoom}`;

  return (
    <div className={`ui-doc-viewer ${isFullScreen ? 'ui-doc-viewer--fullscreen' : ''}`}>
      <div className="ui-doc-viewer__chrome">
        <div className="ui-doc-viewer__head">
          <div className="ui-doc-viewer__title-block">
            {onClose && (
              <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={onClose}>
                Back
              </Button>
            )}
            <div>
              <h2>{docModel?.title || 'Document Viewer'}</h2>
              <div className="ui-doc-viewer__sub">
                {docModel?.documentNumber && <span>No: <strong>{docModel.documentNumber}</strong></span>}
                {docModel?.status && <span className="ui-doc-viewer__badge">{docModel.status}</span>}
              </div>
            </div>
          </div>

          <div className="ui-doc-viewer__actions">
            {extraHeaderControls}
            {docModel?.exportPayload && perms.canExportReports && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  icon={FileSpreadsheet}
                  disabled={Boolean(busyAction)}
                  onClick={() => handleExport('csv')}
                >
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon={FileSpreadsheet}
                  disabled={Boolean(busyAction)}
                  onClick={() => handleExport('excel')}
                >
                  Excel (.xlsx)
                </Button>
              </>
            )}
            {perms.canDownloadDocuments && docModel && (
              <Button
                size="sm"
                variant="outline"
                icon={Download}
                loading={busyAction === 'pdf'}
                disabled={Boolean(busyAction)}
                onClick={handleDownloadPdf}
              >
                Download PDF
              </Button>
            )}
            {perms.canPrintDocuments && docModel && (
              <Button size="sm" variant="primary" icon={Printer} onClick={handlePrint}>
                Print ({paperSize})
              </Button>
            )}
            {perms.canManageDocumentSettings && (
              <Button
                size="sm"
                variant="ghost"
                icon={Settings}
                onClick={() => navigate('/settings/documents')}
                title="Document Template Settings"
              >
                Settings
              </Button>
            )}
          </div>
        </div>

        <DocumentToolbar
          currentPage={currentPage}
          totalPages={totalPages}
          isEstimatedPagination
          onPrevPage={() => scrollToEstimatedPage(currentPage - 1)}
          onNextPage={() => scrollToEstimatedPage(currentPage + 1)}
          zoom={zoom}
          fitMode={fitMode}
          onZoomIn={() => {
            setFitMode('custom');
            const idx = ZOOM_STEPS.indexOf(zoom);
            if (idx < ZOOM_STEPS.length - 1) setZoom(ZOOM_STEPS[idx + 1]);
          }}
          onZoomOut={() => {
            setFitMode('custom');
            const idx = ZOOM_STEPS.indexOf(zoom);
            if (idx > 0) setZoom(ZOOM_STEPS[idx - 1]);
          }}
          onFitWidth={() => setFitMode('fit-width')}
          onFitPage={() => setFitMode('fit-page')}
          onResetZoom={() => {
            setFitMode('custom');
            setZoom(100);
          }}
          isFullScreen={isFullScreen}
          onToggleFullScreen={() => setIsFullScreen((f) => !f)}
          templateId={templateId}
          onChangeTemplate={setTemplateId}
          paperSize={paperSize}
          onChangePaperSize={setPaperSize}
          orientation={orientation}
          onChangeOrientation={setOrientation}
        />
      </div>

      <div ref={canvasRef} className="ui-doc-viewer__canvas">
        {loading ? (
          <div className="ui-doc-viewer__state">Loading formatted document preview...</div>
        ) : error ? (
          <div className="ui-doc-viewer__state ui-doc-viewer__state--error">
            <AlertTriangle size={20} />
            <p>{error}</p>
          </div>
        ) : !docModel ? (
          <div className="ui-doc-viewer__state">Select a document to preview, print, or export.</div>
        ) : (
          <div className={`ui-doc-viewer__zoom-stage ${zoomClass}`}>
            {customRenderer ? (
              customRenderer({ settings, templateId, paperSize, orientation })
            ) : (
              <CanonicalDocumentRenderer
                document={docModel}
                settings={settings}
                templateId={templateId}
                paperSize={paperSize}
                orientation={orientation}
                pageLabel={totalPages > 1 ? `Est. Pages: ${totalPages}` : 'Page 1'}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default DocumentViewer;
