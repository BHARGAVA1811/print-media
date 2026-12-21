import { ArrowLeft, CheckCircle2, Eye, FileDown, List, PlusSquare, X } from 'lucide-react';
import Button from './Button';
import './OrderFormActions.css';

export function OrderFormActions({
  isEdit = false,
  saving = false,
  canEdit = true,
  draftLabel = 'Save as Draft',
  confirmLabel = '',
  previewLabel = 'Preview RO',
  onSaveDraft,
  onConfirmOrder,
  onSaveAndNew,
  onPreview,
  onGoToList,
  onCancel,
}) {
  const finalConfirmLabel = confirmLabel || (isEdit ? 'Save Order Changes' : 'Save Order');

  return (
    <div className="ui-order-actions">
      <div className="ui-order-actions__left">
        {onGoToList && (
          <Button
            type="button"
            variant="outline"
            icon={List}
            onClick={onGoToList}
            disabled={saving}
          >
            Go to List
          </Button>
        )}
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            icon={isEdit ? ArrowLeft : X}
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
        )}
        {onPreview && (
          <Button
            type="button"
            variant="outline"
            icon={Eye}
            onClick={onPreview}
            disabled={saving}
          >
            {previewLabel}
          </Button>
        )}
      </div>

      {canEdit && (
        <div className="ui-order-actions__right">
          {onSaveDraft && (
            <Button
              type="button"
              variant="outline"
              icon={FileDown}
              loading={saving}
              disabled={saving}
              onClick={onSaveDraft}
            >
              {draftLabel}
            </Button>
          )}
          {!isEdit && onSaveAndNew && (
            <Button
              type="button"
              variant="outline"
              icon={PlusSquare}
              loading={saving}
              disabled={saving}
              onClick={onSaveAndNew}
            >
              Save &amp; New
            </Button>
          )}
          {onConfirmOrder && (
            <Button
              type="button"
              variant="primary"
              icon={CheckCircle2}
              loading={saving}
              disabled={saving}
              onClick={onConfirmOrder}
            >
              {finalConfirmLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default OrderFormActions;
