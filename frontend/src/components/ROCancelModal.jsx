import { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import InputField from './InputField';
import './ROCancelModal.css';

export function ROCancelModal({ isOpen, ro, loading = false, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!isOpen || !ro) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Cancellation reason is required to cancel a Release Order.');
      return;
    }
    onConfirm?.(reason.trim());
  };

  const handleClose = () => {
    setReason('');
    setError('');
    onClose?.();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Cancel Release Order" size="sm">
      <form className="ui-ro-cancel" onSubmit={handleSubmit} noValidate>
        <p className="ui-ro-cancel__text">
          Cancelling RO <strong>{ro.roNumber}</strong> permanently retires this RO number and marks
          unexecuted entries Cancelled. Eligible Order Form entries will become available again.
        </p>

        <InputField
          label="Cancellation Reason"
          multiline
          rows={3}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError('');
          }}
          placeholder="Client schedule cancellation, rate revision before press, etc."
          error={error}
          required
        />

        <div className="ui-ro-cancel__actions">
          <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
            Keep RO
          </Button>
          <Button type="submit" variant="danger" loading={loading}>
            Confirm RO Cancellation
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default ROCancelModal;
