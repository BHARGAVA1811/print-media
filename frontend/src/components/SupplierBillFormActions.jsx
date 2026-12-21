import { CheckCircle2, Eye, List, PlusSquare, Save, X } from 'lucide-react';
import Button from './Button';
import './SupplierBillFormActions.css';

export function SupplierBillFormActions({
  isDraft = true,
  isDirty = false,
  busy = false,
  canRecord = true,
  onSaveDraft,
  onPreview,
  onSaveAndRecord,
  onSaveAndNew,
  onGoToList,
  onCancel,
}) {
  return (
    <div className="ui-sb-form-actions">
      <div className="ui-sb-form-actions__left">
        <Button type="button" variant="ghost" size="sm" icon={List} onClick={onGoToList}>
          Go To List
        </Button>
        <Button type="button" variant="outline" size="sm" icon={X} onClick={onCancel}>
          Cancel
        </Button>
        {isDirty ? <span className="ui-sb-dirty-pill">Unsaved changes</span> : null}
        {isDraft ? (
          <span className="ui-sb-draft-note">
            Drafts do not lock RO entries or create Payables until recorded.
          </span>
        ) : null}
      </div>

      <div className="ui-sb-form-actions__right">
        <Button type="button" variant="outline" size="sm" icon={Eye} disabled={busy} onClick={onPreview}>
          Preview Record
        </Button>

        {isDraft ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Save}
            loading={busy}
            onClick={onSaveDraft}
          >
            Save as Draft
          </Button>
        ) : null}

        {isDraft ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={PlusSquare}
            loading={busy}
            disabled={!canRecord}
            onClick={onSaveAndNew}
          >
            Record &amp; New
          </Button>
        ) : null}

        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={CheckCircle2}
          loading={busy}
          disabled={!canRecord}
          onClick={onSaveAndRecord}
        >
          Save &amp; Record Bill
        </Button>
      </div>
    </div>
  );
}

export default SupplierBillFormActions;
