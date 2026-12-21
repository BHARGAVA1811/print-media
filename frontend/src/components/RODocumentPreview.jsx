import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import { DocumentViewer } from './documents';
import { documentService } from '../services/documents/documentService';
import { documentSettingsService } from '../services/documents/documentSettingsService';
import './RODocumentPreview.css';

export function RODocumentPreview({
  isOpen,
  ro,
  company,
  onClose,
}) {
  // Default to Publisher-facing view to protect client billing rates & agency margins
  const [audience, setAudience] = useState('publisher');
  const [previewState, setPreviewState] = useState({ loading: false, error: '', data: null });
  const perms = documentSettingsService.getDocumentPermissions();

  useEffect(() => {
    if (!isOpen || !ro) return undefined;
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (active) setPreviewState((p) => ({ ...p, loading: true, error: '' }));
    });
    documentService
      .getDocumentPreview({
        documentType: ro.mediaType === 'Electronic' ? 'electronic-ro' : 'print-ro',
        documentId: ro.id,
        companyId: ro.companyId || company?.id || 'KCPL',
        query: { audience },
        rawRecord: ro,
      })
      .then((res) => {
        if (active) setPreviewState({ loading: false, error: '', data: res });
      })
      .catch((err) => {
        if (active) setPreviewState({ loading: false, error: err.message, data: null });
      });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [isOpen, ro, company?.id, audience]);

  if (!isOpen || !ro) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Release Order Document — ${ro.roNumber}`}
      size="xl"
    >
      <DocumentViewer
        document={previewState.data?.document || null}
        settings={previewState.data?.settings || null}
        initialTemplateId={previewState.data?.templateId || 'corporate-blue'}
        loading={previewState.loading}
        error={previewState.error}
        onClose={onClose}
        extraHeaderControls={
          perms.canViewInternalCommercials ? (
            <div className="ui-ro-doc-toggle" role="group" aria-label="Document disclosure view">
              <Button
                size="sm"
                variant={audience === 'publisher' ? 'primary' : 'outline'}
                icon={EyeOff}
                onClick={() => setAudience('publisher')}
              >
                Publisher Copy
              </Button>
              <Button
                size="sm"
                variant={audience === 'internal' ? 'primary' : 'outline'}
                icon={Eye}
                onClick={() => setAudience('internal')}
              >
                Internal Agency Copy
              </Button>
            </div>
          ) : null
        }
      />
    </Modal>
  );
}

export default RODocumentPreview;
