import { useState } from 'react';
import Modal from '../Modal';
import Button from '../Button';
import InputField from '../InputField';
import { formatCurrencyINR } from '../../utils/formatters';
import { fromPaise, toPaise } from '../../utils/clientBillCalculationUtils';
import './InvoiceAllocationModal.css';

function InvoiceAllocationBody({ invoices, receiptAmount, existingAllocations, onApply, onClose }) {
  const [allocMap, setAllocMap] = useState(() => {
    const init = {};
    (existingAllocations || []).forEach((a) => {
      init[a.clientBillId] = String(a.amount || '');
    });
    return init;
  });
  const [error, setError] = useState('');

  const receiptPaise = Math.max(0, toPaise(receiptAmount));
  const totalAllocatedPaise = invoices.reduce(
    (sum, inv) => sum + Math.max(0, toPaise(allocMap[inv.clientBillId] || 0)),
    0
  );
  const unallocatedPaise = Math.max(0, receiptPaise - totalAllocatedPaise);

  const handleAutoAllocate = () => {
    let remaining = receiptPaise;
    const next = {};
    for (const inv of invoices) {
      if (remaining <= 0) break;
      const outP = toPaise(inv.outstandingAmount);
      const takeP = Math.min(remaining, outP);
      if (takeP > 0) {
        next[inv.clientBillId] = fromPaise(takeP).toFixed(2);
        remaining -= takeP;
      }
    }
    setAllocMap(next);
    setError('');
  };

  const handleSave = () => {
    if (receiptPaise > 0 && totalAllocatedPaise > receiptPaise) {
      setError('Total allocated amount cannot exceed available receipt amount.');
      return;
    }
    for (const inv of invoices) {
      const valP = toPaise(allocMap[inv.clientBillId] || 0);
      if (valP > toPaise(inv.outstandingAmount)) {
        setError(`Allocation for ${inv.billNumber} exceeds invoice outstanding balance.`);
        return;
      }
    }
    const list = invoices
      .filter((inv) => toPaise(allocMap[inv.clientBillId] || 0) > 0)
      .map((inv) => ({
        clientBillId: inv.clientBillId,
        billNumber: inv.billNumber,
        amount: fromPaise(toPaise(allocMap[inv.clientBillId])),
      }));
    onApply?.(list);
  };

  return (
    <div className="ui-acc-alloc">
      <div className="ui-acc-alloc__bar">
        <div>
          <span>Receipt Amount</span>
          <strong>{formatCurrencyINR(fromPaise(receiptPaise))}</strong>
        </div>
        <div>
          <span>Total Allocated</span>
          <strong>{formatCurrencyINR(fromPaise(totalAllocatedPaise))}</strong>
        </div>
        <div>
          <span>Unallocated Advance</span>
          <strong>{formatCurrencyINR(fromPaise(unallocatedPaise))}</strong>
        </div>
        <Button size="sm" variant="outline" onClick={handleAutoAllocate}>
          Auto-Allocate FIFO
        </Button>
      </div>

      {!invoices.length ? (
        <p className="ui-acc-alloc__empty">No open outstanding invoices found for this client.</p>
      ) : (
        <div className="ui-acc-alloc__table-wrap">
          <table className="ui-acc-alloc__table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Invoice Amt</th>
                <th style={{ textAlign: 'right' }}>Prev Recd</th>
                <th style={{ textAlign: 'right' }}>Outstanding</th>
                <th style={{ width: 140 }}>Allocate (Rs.)</th>
                <th style={{ textAlign: 'right' }}>Remaining</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => {
                const curAllocP = Math.max(0, toPaise(allocMap[inv.clientBillId] || 0));
                const remP = Math.max(0, toPaise(inv.outstandingAmount) - curAllocP);
                return (
                  <tr key={inv.clientBillId}>
                    <td><strong>{inv.billNumber}</strong></td>
                    <td>{inv.billDate}</td>
                    <td className="ui-acc-alloc__amt">{formatCurrencyINR(inv.invoiceAmount)}</td>
                    <td className="ui-acc-alloc__amt">{formatCurrencyINR(inv.previouslyReceivedAmount)}</td>
                    <td className="ui-acc-alloc__amt">{formatCurrencyINR(inv.outstandingAmount)}</td>
                    <td>
                      <InputField
                        type="number"
                        step="0.01"
                        min="0"
                        value={allocMap[inv.clientBillId] ?? ''}
                        onChange={(e) => {
                          setAllocMap((prev) => ({ ...prev, [inv.clientBillId]: e.target.value }));
                          setError('');
                        }}
                        placeholder="0.00"
                      />
                    </td>
                    <td className="ui-acc-alloc__amt">{formatCurrencyINR(fromPaise(remP))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {error && <p className="ui-acc-alloc__err">{error}</p>}

      <div className="ui-acc-alloc__footer">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleSave}>Apply Invoice Allocations</Button>
      </div>
    </div>
  );
}

export function InvoiceAllocationModal({
  isOpen,
  onClose,
  invoices = [],
  receiptAmount = 0,
  existingAllocations = [],
  onApply,
}) {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Allocate Receipt Against Outstanding Client Invoices"
      size="lg"
    >
      <InvoiceAllocationBody
        key={`${receiptAmount}-${invoices.length}`}
        invoices={invoices}
        receiptAmount={receiptAmount}
        existingAllocations={existingAllocations}
        onApply={onApply}
        onClose={onClose}
      />
    </Modal>
  );
}

export default InvoiceAllocationModal;
