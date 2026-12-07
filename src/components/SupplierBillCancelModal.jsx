import { useState } from 'react';
import { AlertTriangle, Ban } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import { formatCurrencyINR } from '../utils/formatters';
import './SupplierBillCancelModal.css';

export function SupplierBillCancelModal({
  isOpen,
  bill,
  loading = false,
  onClose,
  onConfirm,
}) {
  const [reason, setReason] = useState('');

  if (!isOpen || !bill) return null;
  const hasPayments = Number(bill.paidAmount || 0) > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim() || hasPayments) return;
    onConfirm(reason.trim());
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancel Supplier Bill — ${bill.internalReferenceNumber || bill.supplierBillNumber}`}
      size="md"
    >
      <form className="ui-sb-cancel-modal" onSubmit={handleSubmit}>
        <div className="ui-sb-cancel-modal__warn">
          <AlertTriangle size={18} />
          <div>
            <strong>Cancellation Policy:</strong> Cancelling preserves the vendor invoice record and
            reason, removes active Supplier Payables, and releases unallocated RO entries for
            rebilling. Client Bills and Client Billing Statuses remain completely unaffected.
          </div>
        </div>

        {hasPayments ? (
          <div className="ui-sb-cancel-modal__block" role="alert">
            <Ban size={16} />
            <div>
              <strong>Cancellation Blocked:</strong> This supplier bill already has{' '}
              <strong>{formatCurrencyINR(bill.paidAmount)}</strong> paid via supplier bank payment
              allocations. Reverse payment vouchers first before cancelling.
            </div>
          </div>
        ) : (
          <label className="ui-sb-cancel-modal__field">
            <span>
              Cancellation Reason <em>*</em>
            </span>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason (e.g. Incorrect supplier rate / Duplicate vendor credit received)..."
            />
          </label>
        )}

        <div className="ui-sb-cancel-modal__actions">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="submit"
            variant="danger"
            icon={Ban}
            loading={loading}
            disabled={hasPayments || !reason.trim()}
          >
            Confirm Cancel Bill
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default SupplierBillCancelModal;
