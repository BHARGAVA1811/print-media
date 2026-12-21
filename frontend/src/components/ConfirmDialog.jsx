import { AlertTriangle, Info } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import './ConfirmDialog.css';

export function ConfirmDialog({
  isOpen = false,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'warning',
  loading = false,
}) {
  const Icon = tone === 'info' ? Info : AlertTriangle;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="ui-confirm">
        <div className={`ui-confirm__icon ui-confirm__icon--${tone}`}>
          <Icon size={22} />
        </div>
        <p className="ui-confirm__message">{message}</p>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
