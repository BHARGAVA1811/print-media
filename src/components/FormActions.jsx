import { ArrowLeft, List, PlusCircle, Save, X } from 'lucide-react';
import Button from './Button';
import './FormActions.css';

export function FormActions({
  isEdit = false,
  isView = false,
  saving = false,
  saveLabel = null,
  onSaveAndNew,
  onGoToList,
  onCancel,
  onEditFromView,
}) {
  return (
    <div className="pm-card ui-form-actions">
      <div className="ui-form-actions__left">
        {onGoToList && (
          <Button variant="outline" size="md" icon={List} onClick={onGoToList}>
            Go to List
          </Button>
        )}
        {onCancel && !isView && (
          <Button variant="ghost" size="md" icon={X} onClick={onCancel}>
            Cancel
          </Button>
        )}
        {isView && onCancel && (
          <Button variant="ghost" size="md" icon={ArrowLeft} onClick={onCancel}>
            Back
          </Button>
        )}
      </div>

      <div className="ui-form-actions__right">
        {isView && onEditFromView && (
          <Button variant="primary" size="md" onClick={onEditFromView}>
            Edit Record
          </Button>
        )}
        {!isView && !isEdit && onSaveAndNew && (
          <Button
            type="button"
            variant="outline"
            size="md"
            icon={PlusCircle}
            loading={saving}
            onClick={onSaveAndNew}
          >
            Save &amp; New
          </Button>
        )}
        {!isView && (
          <Button type="submit" variant="primary" size="md" icon={Save} loading={saving}>
            {saveLabel || (isEdit ? 'Update' : 'Save')}
          </Button>
        )}
      </div>
    </div>
  );
}

export default FormActions;
