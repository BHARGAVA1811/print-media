import { useState } from 'react';
import { AlertTriangle, Ban } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import { formatCurrencyINR } from '../utils/formatters';
import './ClientBillCancelModal.css';

export function ClientBillCancelModal({
  isOpen,
  bill,
  loading = false,
  onClose,
  onConfirm,
}) {
  const [reason, setReason] = useState('');

  if (!isOpen || !bill) return null;
  const hasPayments = Number(bill.receivedAmount || 0) > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim() || hasPayments) return;
    onConfirm(reason.trim());
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancel Client Invoice — ${bill.billNumber}`}
      size="md"
    >
      <form className="ui-cb-cancel-modal" onSubmit={handleSubmit}>
        <div className="ui-cb-cancel-modal__warn">
          <AlertTriangle size={18} />
          <div>
            <strong>Cancellation Policy Notice (Demonstration Workflow):</strong> Cancelling{' '}
            <strong>{bill.billNumber}</strong> permanently retires the issued invoice number,
            removes active receivables, and frees unallocated RO entries for rebilling. Production
            GST cancellation / Credit Note workflows require tax-compliance confirmation.
          </div>
        </div>

        {hasPayments ? (
          <div className="ui-cb-cancel-modal__block" role="alert">
            <Ban size={16} />
            <div>
              <strong>Cancellation Blocked:</strong> This invoice has{' '}
              <strong>{formatCurrencyINR(bill.receivedAmount)}</strong> allocated via receipt
              vouchers. Reverse the payment allocation first or issue a Credit Note instead of
              cancelling directly.
            </div>
          </div>
        ) : (
          <label className="ui-cb-cancel-modal__field">
            <span>
              Cancellation Reason <em>*</em>
            </span>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter mandatory cancellation reason (e.g. Incorrect GSTIN / Client requested split bill)..."
            />
          </label>
        )}

        <div className="ui-cb-cancel-modal__actions">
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
            Confirm Cancel Invoice
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default ClientBillCancelModal;
