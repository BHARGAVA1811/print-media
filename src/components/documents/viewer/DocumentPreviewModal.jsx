import { useEffect, useState } from 'react';
import Modal from '../../Modal';
import { DocumentViewer } from './DocumentViewer';
import { documentService } from '../../../services/documents/documentService';
import './DocumentPreviewModal.css';

const EMPTY_QUERY = {};

export function DocumentPreviewModal({
  isOpen = false,
  onClose,
  documentType,
  documentId = '',
  companyId = 'KCPL',
  branchId = 'ALL',
  financialYearId = '2026-2027',
  query = EMPTY_QUERY,
  rawRecord = null,
  reportData = null,
  extraHeaderControls = null,
}) {
  const [state, setState] = useState({
    loading: false,
    error: '',
    document: null,
    settings: null,
    templateId: 'corporate-blue',
  });

  useEffect(() => {
    if (!isOpen || !documentType) return undefined;
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (active) setState((p) => ({ ...p, loading: true, error: '' }));
    });
    documentService
      .getDocumentPreview({
        documentType,
        documentId,
        companyId,
        branchId,
        financialYearId,
        query,
        rawRecord,
        reportData,
      })
      .then((res) => {
        if (!active) return;
        setState({
          loading: false,
          error: '',
          document: res.document,
          settings: res.settings,
          templateId: res.templateId,
        });
      })
      .catch((err) => {
        if (!active) return;
        setState({
          loading: false,
          error: err.message || 'Unable to load document.',
          document: null,
          settings: null,
          templateId: 'corporate-blue',
        });
      });

    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [isOpen, documentType, documentId, companyId, branchId, financialYearId, query, rawRecord, reportData]);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={state.document ? `${state.document.title} — ${state.document.documentNumber}` : 'Document Preview'}
      size="xl"
    >
      <div className="ui-doc-preview-modal">
        <DocumentViewer
          key={state.document ? `${state.document.documentType}-${state.document.documentNumber}` : 'pending'}
          document={state.document}
          settings={state.settings}
          initialTemplateId={state.templateId}
          loading={state.loading}
          error={state.error}
          onClose={onClose}
          extraHeaderControls={extraHeaderControls}
        />
      </div>
    </Modal>
  );
}

export default DocumentPreviewModal;
