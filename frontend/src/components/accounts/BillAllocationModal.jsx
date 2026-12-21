import { useState } from 'react';
import Modal from '../Modal';
import Button from '../Button';
import InputField from '../InputField';
import { formatCurrencyINR } from '../../utils/formatters';
import { fromPaise, toPaise } from '../../utils/clientBillCalculationUtils';
import './BillAllocationModal.css';

function BillAllocationBody({ bills, paymentAmount, existingAllocations, onApply, onClose }) {
  const [allocMap, setAllocMap] = useState(() => {
    const init = {};
    (existingAllocations || []).forEach((a) => {
      init[a.supplierBillId] = String(a.amount || '');
    });
    return init;
  });
  const [error, setError] = useState('');

  const payPaise = Math.max(0, toPaise(paymentAmount));
  const totalAllocatedPaise = bills.reduce(
    (sum, bill) => sum + Math.max(0, toPaise(allocMap[bill.supplierBillId] || 0)),
    0
  );
  const unallocatedPaise = Math.max(0, payPaise - totalAllocatedPaise);

  const handleAutoAllocate = () => {
    let remaining = payPaise;
    const next = {};
    for (const bill of bills) {
      if (remaining <= 0) break;
      const outP = toPaise(bill.outstandingAmount);
      const takeP = Math.min(remaining, outP);
      if (takeP > 0) {
        next[bill.supplierBillId] = fromPaise(takeP).toFixed(2);
        remaining -= takeP;
      }
    }
    setAllocMap(next);
    setError('');
  };

  const handleSave = () => {
    if (payPaise > 0 && totalAllocatedPaise > payPaise) {
      setError('Total allocated amount cannot exceed payment amount.');
      return;
    }
    for (const bill of bills) {
      const valP = toPaise(allocMap[bill.supplierBillId] || 0);
      if (valP > toPaise(bill.outstandingAmount)) {
        setError(`Allocation for ${bill.billNumber} exceeds outstanding bill payable.`);
        return;
      }
    }
    const list = bills
      .filter((bill) => toPaise(allocMap[bill.supplierBillId] || 0) > 0)
      .map((bill) => ({
        supplierBillId: bill.supplierBillId,
        billType: bill.billType,
        billNumber: bill.billNumber,
        amount: fromPaise(toPaise(allocMap[bill.supplierBillId])),
      }));
    onApply?.(list);
  };

  return (
    <div className="ui-acc-bill-alloc">
      <div className="ui-acc-bill-alloc__bar">
        <div>
          <span>Payment Amount</span>
          <strong>{formatCurrencyINR(fromPaise(payPaise))}</strong>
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

      {!bills.length ? (
        <p className="ui-acc-bill-alloc__empty">No open outstanding publisher/channel bills found.</p>
      ) : (
        <div className="ui-acc-bill-alloc__table-wrap">
          <table className="ui-acc-bill-alloc__table">
            <thead>
              <tr>
                <th>Supplier Bill #</th>
                <th>Media</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Bill Amt</th>
                <th style={{ textAlign: 'right' }}>Prev Paid</th>
                <th style={{ textAlign: 'right' }}>Outstanding</th>
                <th style={{ width: 140 }}>Pay Now (Rs.)</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => (
                <tr key={bill.supplierBillId}>
                  <td><strong>{bill.billNumber}</strong></td>
                  <td>{bill.billType}</td>
                  <td>{bill.billDate}</td>
                  <td className="ui-acc-bill-alloc__amt">{formatCurrencyINR(bill.billAmount)}</td>
                  <td className="ui-acc-bill-alloc__amt">{formatCurrencyINR(bill.previouslyPaidAmount)}</td>
                  <td className="ui-acc-bill-alloc__amt">{formatCurrencyINR(bill.outstandingAmount)}</td>
                  <td>
                    <InputField
                      type="number"
                      step="0.01"
                      min="0"
                      value={allocMap[bill.supplierBillId] ?? ''}
                      onChange={(e) => {
                        setAllocMap((prev) => ({ ...prev, [bill.supplierBillId]: e.target.value }));
                        setError('');
                      }}
                      placeholder="0.00"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && <p className="ui-acc-bill-alloc__err">{error}</p>}

      <div className="ui-acc-bill-alloc__footer">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleSave}>Apply Bill Allocations</Button>
      </div>
    </div>
  );
}

export function BillAllocationModal({
  isOpen,
  onClose,
  bills = [],
  paymentAmount = 0,
  existingAllocations = [],
  onApply,
}) {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Allocate Payment Against Outstanding Publisher &amp; Channel Bills"
      size="lg"
    >
      <BillAllocationBody
        key={`${paymentAmount}-${bills.length}`}
        bills={bills}
        paymentAmount={paymentAmount}
        existingAllocations={existingAllocations}
        onApply={onApply}
        onClose={onClose}
      />
    </Modal>
  );
}

export default BillAllocationModal;
