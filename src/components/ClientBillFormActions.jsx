import { CheckCircle2, Eye, List, PlusSquare, Save, X } from 'lucide-react';
import Button from './Button';
import './ClientBillFormActions.css';

export function ClientBillFormActions({
  isDraft = true,
  isDirty = false,
  busy = false,
  canIssue = true,
  onSaveDraft,
  onPreview,
  onSaveAndIssue,
  onSaveAndNew,
  onGoToList,
  onCancel,
}) {
  return (
    <div className="ui-cb-form-actions">
      <div className="ui-cb-form-actions__left">
        <Button type="button" variant="ghost" size="sm" icon={List} onClick={onGoToList}>
          Go To List
        </Button>
        <Button type="button" variant="outline" size="sm" icon={X} onClick={onCancel}>
          Cancel
        </Button>
        {isDirty ? (
          <span className="ui-cb-dirty-pill">Unsaved changes</span>
        ) : null}
        {isDraft ? (
          <span className="ui-cb-draft-note">
            Draft selections do not lock RO entries until issued.
          </span>
        ) : null}
      </div>

      <div className="ui-cb-form-actions__right">
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={Eye}
          disabled={busy}
          onClick={onPreview}
        >
          Preview Bill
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
            disabled={!canIssue}
            onClick={onSaveAndNew}
          >
            Issue &amp; New
          </Button>
        ) : null}

        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={CheckCircle2}
          loading={busy}
          disabled={!canIssue}
          onClick={onSaveAndIssue}
        >
          Save &amp; Issue Bill
        </Button>
      </div>
    </div>
  );
}

export default ClientBillFormActions;
