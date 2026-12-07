import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { Breadcrumbs, Button } from '../../components';
import { DocumentViewer } from '../../components/documents';
import { documentService } from '../../services/documents/documentService';
import { documentSettingsService } from '../../services/documents/documentSettingsService';
import { useCompany } from '../../hooks/useCompany';
import './DocumentPreviewPage.css';

export function DocumentPreviewPage() {
  const { documentType = '', documentId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();

  const companyId = selectedCompany?.id || 'KCPL';
  const financialYearId = selectedFY?.id || '2026-2027';
  const perms = documentSettingsService.getDocumentPermissions();

  const queryObj = useMemo(() => {
    const obj = {};
    for (const [k, v] of searchParams.entries()) obj[k] = v;
    return obj;
  }, [searchParams]);

  const [state, setState] = useState({
    loading: true,
    error: '',
    document: null,
    settings: null,
    templateId: 'corporate-blue',
  });

  useEffect(() => {
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (active) setState((p) => ({ ...p, loading: true, error: '' }));
    });

    documentService
      .getDocumentPreview({
        documentType,
        documentId: documentId === 'report' ? '' : documentId,
        companyId,
        branchId: queryObj.branchId || activeBranch || 'ALL',
        financialYearId,
        query: queryObj,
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
          error: err.message || 'Unable to load requested document.',
          document: null,
          settings: null,
          templateId: 'corporate-blue',
        });
      });

    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [documentType, documentId, companyId, activeBranch, financialYearId, queryObj]);

  const isROOrOrder = ['print-ro', 'electronic-ro', 'print-order', 'electronic-order'].includes(documentType);
  const isVoucher = ['cash-receipt', 'bank-deposit', 'cash-payment', 'bank-payment'].includes(documentType);
  const currentAudience = queryObj.audience === 'internal' ? 'internal' : 'external';
  const showInternalJE = queryObj.showInternalJE === '1';

  const extraControls = (
    <>
      {isROOrOrder && perms.canViewInternalCommercials && (
        <Button
          size="sm"
          variant={currentAudience === 'internal' ? 'primary' : 'outline'}
          icon={currentAudience === 'internal' ? Eye : EyeOff}
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            if (currentAudience === 'internal') next.delete('audience');
            else next.set('audience', 'internal');
            setSearchParams(next);
          }}
        >
          {currentAudience === 'internal' ? 'Internal Copy (Margins Visible)' : 'External Copy (Confidential Hidden)'}
        </Button>
      )}
      {isVoucher && perms.canViewInternalCommercials && (
        <Button
          size="sm"
          variant={showInternalJE ? 'primary' : 'outline'}
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            if (showInternalJE) next.delete('showInternalJE');
            else next.set('showInternalJE', '1');
            setSearchParams(next);
          }}
        >
          {showInternalJE ? 'Hide Journal Entries' : 'Show Internal Ledger Lines'}
        </Button>
      )}
    </>
  );

  return (
    <div className="screen-doc-preview-page">
      <div className="screen-doc-preview-page__crumb">
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/dashboard' },
            { label: 'Document Viewer' },
            { label: state.document?.documentNumber || documentType },
          ]}
        />
      </div>

      <DocumentViewer
        document={state.document}
        settings={state.settings}
        initialTemplateId={state.templateId}
        loading={state.loading}
        error={state.error}
        extraHeaderControls={extraControls}
        onClose={() => navigate(-1)}
      />
    </div>
  );
}

export default DocumentPreviewPage;
