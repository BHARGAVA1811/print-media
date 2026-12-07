import { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import InputField from './InputField';
import './OrderCancelModal.css';

export function OrderCancelModal({
  isOpen,
  order,
  loading = false,
  onClose,
  onConfirm,
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!isOpen || !order) return null;

  const isConfirmed = order.status !== 'Draft';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isConfirmed && !reason.trim()) {
      setError('Cancellation reason is required for confirmed orders.');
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
    <Modal isOpen={isOpen} onClose={handleClose} title="Cancel Order" size="sm">
      <form className="ui-order-cancel" onSubmit={handleSubmit} noValidate>
        <p className="ui-order-cancel__text">
          You are about to cancel Order <strong>{order.orderNumber}</strong> for{' '}
          <strong>{order.clientName}</strong>. Cancelled order numbers remain permanently retired
          and cannot be reused.
        </p>

        <InputField
          label={isConfirmed ? 'Cancellation Reason' : 'Cancellation Reason (Optional)'}
          multiline
          rows={3}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError('');
          }}
          placeholder="Specify client request, schedule change, or booking error..."
          error={error}
          required={isConfirmed}
        />

        <div className="ui-order-cancel__actions">
          <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
            Keep Order
          </Button>
          <Button type="submit" variant="danger" loading={loading}>
            Confirm Cancellation
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default OrderCancelModal;
