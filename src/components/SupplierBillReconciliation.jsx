import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import { DEFAULT_RECONCILIATION_TOLERANCE } from '../utils/supplierBillCalculationUtils';
import './SupplierBillReconciliation.css';

export function SupplierBillReconciliation({
  form,
  totals,
  isLocked = false,
  onChange,
}) {
  const status = totals.reconciliationStatus;
  const diff = totals.reconciliationDifference;

  return (
    <section className="ui-sb-recon-card">
      <div className="ui-sb-recon-card__head">
        <div>
          <h3>Section D — Supplier Invoice Reconciliation</h3>
          <p>
            Enter the actual Net Total and Tax stated on the paper/PDF invoice received from the
            supplier. Material differences exceeding ±₹{DEFAULT_RECONCILIATION_TOLERANCE} must be
            reconciled on entry lines before final recording.
          </p>
        </div>

        {status === 'MATCHED' ? (
          <span className="ui-sb-recon-pill is-ok">
            <CheckCircle2 size={14} /> Reconciled Match
          </span>
        ) : status === 'WITHIN_TOLERANCE' ? (
          <span className="ui-sb-recon-pill is-warn">
            <AlertTriangle size={14} /> Variance Within ±₹{DEFAULT_RECONCILIATION_TOLERANCE} Tolerance
          </span>
        ) : status === 'MATERIAL_MISMATCH' ? (
          <span className="ui-sb-recon-pill is-danger">
            <AlertTriangle size={14} /> Material Mismatch
          </span>
        ) : null}
      </div>

      <div className="ui-sb-recon-grid">
        <label className="ui-sb-field">
          <span>Supplier Invoice Stated Total (₹)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            disabled={isLocked}
            value={form.supplierInvoiceStatedTotal}
            onChange={(e) => onChange('supplierInvoiceStatedTotal', e.target.value)}
            placeholder="Printed total on vendor bill..."
          />
        </label>

        <label className="ui-sb-field">
          <span>Supplier Stated Tax Amount (Optional ₹)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            disabled={isLocked}
            value={form.supplierStatedTaxAmount}
            onChange={(e) => onChange('supplierStatedTaxAmount', e.target.value)}
            placeholder="Optional tax cross-check"
          />
          {totals.taxReconciliationDifference !== 0 ? (
            <small className="ui-sb-warn">
              Tax Diff: {totals.taxReconciliationDifference > 0 ? '+' : ''}
              {formatCurrencyINR(totals.taxReconciliationDifference)} vs calculated GST
            </small>
          ) : null}
        </label>

        <label className="ui-sb-field">
          <span>Reconciliation Difference</span>
          <input
            type="text"
            readOnly
            className={`tabular-nums ${
              status === 'MATERIAL_MISMATCH' ? 'is-bad' : status === 'WITHIN_TOLERANCE' ? 'is-warn' : ''
            }`}
            value={
              status === 'NOT_ENTERED'
                ? 'Not Entered'
                : `${diff > 0 ? '+' : ''}${formatCurrencyINR(diff)}`
            }
          />
        </label>

        <label className="ui-sb-field is-span-3">
          <span>
            Reconciliation / Variance Explanation
            {status === 'WITHIN_TOLERANCE' ? <em> *</em> : null}
          </span>
          <input
            type="text"
            disabled={isLocked}
            value={form.reconciliationReason}
            onChange={(e) => onChange('reconciliationReason', e.target.value)}
            placeholder="Required if rounding or stated total differs from calculated Net Payable..."
          />
        </label>
      </div>
    </section>
  );
}

export default SupplierBillReconciliation;
