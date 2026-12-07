import { AlertTriangle } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import './ClientBillCharges.css';

export function ClientBillCharges({
  form,
  totals,
  isEditIssued = false,
  errors = {},
  onChange,
}) {
  return (
    <section className="ui-cb-charges-card">
      <div className="ui-cb-charges-card__head">
        <div>
          <h3>Section B — Charges &amp; Adjustments</h3>
          <p>
            Design Charges are pulled from selected RO entries (never counted twice). Discount
            allows either percentage or fixed reduction with explicit audit reason.
          </p>
        </div>
      </div>

      {totals.hasBillValueDrift ? (
        <div className="ui-cb-charges-warn" role="alert">
          <AlertTriangle size={16} />
          <div>
            <strong>Bill Value Reconciliation Mismatch:</strong> Calculated Bill Value (Base + Extra)
            is {formatCurrencyINR(totals.billValue)}. Resolve before issuing this invoice.
          </div>
        </div>
      ) : null}

      <div className="ui-cb-charges-grid">
        <label className="ui-cb-field">
          <span>Bill Value (Adv. Base + Extra)</span>
          <input
            type="text"
            readOnly
            className="tabular-nums is-emphasis"
            value={formatCurrencyINR(totals.billValue)}
          />
          <small className="ui-cb-note">
            Automatically equals Adv. Base ({formatCurrencyINR(totals.advertisementBaseValue)}) +
            Extra ({formatCurrencyINR(totals.extraCharges)})
          </small>
        </label>

        <label className="ui-cb-field">
          <span>Design Charges (From RO Entries)</span>
          <input
            type="text"
            readOnly
            className="tabular-nums"
            value={formatCurrencyINR(totals.designCharges)}
          />
          <small className="ui-cb-note">Tracked separately from Bill Value to prevent double counting</small>
        </label>

        <label className="ui-cb-field">
          <span>Others (Additional Charges ₹)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            disabled={isEditIssued}
            value={form.otherCharges}
            onChange={(e) => onChange('otherCharges', e.target.value)}
            placeholder="0.00"
          />
          {errors.otherCharges ? <small className="ui-cb-err">{errors.otherCharges}</small> : null}
        </label>

        <label className="ui-cb-field is-span-3">
          <span>
            Others Description {Number(form.otherCharges || 0) > 0 ? <em>*</em> : null}
          </span>
          <input
            type="text"
            disabled={isEditIssued}
            value={form.otherChargesDescription}
            onChange={(e) => onChange('otherChargesDescription', e.target.value)}
            placeholder="Mandatory when Others > ₹0 (e.g. Artwork adaptation / courier handling)"
          />
          {errors.otherChargesDescription ? (
            <small className="ui-cb-err">{errors.otherChargesDescription}</small>
          ) : null}
        </label>

        <label className="ui-cb-field">
          <span>Discount Type</span>
          <select
            disabled={isEditIssued}
            value={form.discountType}
            onChange={(e) => onChange('discountType', e.target.value)}
          >
            <option value="NONE">No Discount</option>
            <option value="PERCENTAGE">Percentage Discount (%)</option>
            <option value="FIXED">Fixed Amount Discount (₹)</option>
          </select>
        </label>

        {form.discountType === 'PERCENTAGE' ? (
          <label className="ui-cb-field">
            <span>Discount Percentage (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              disabled={isEditIssued}
              value={form.discountPercentage}
              onChange={(e) => onChange('discountPercentage', e.target.value)}
            />
          </label>
        ) : form.discountType === 'FIXED' ? (
          <label className="ui-cb-field">
            <span>Fixed Discount Amount (₹)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={isEditIssued}
              value={form.discountAmountInput}
              onChange={(e) => onChange('discountAmountInput', e.target.value)}
            />
          </label>
        ) : (
          <label className="ui-cb-field">
            <span>Computed Discount (₹)</span>
            <input type="text" readOnly value={formatCurrencyINR(0)} />
          </label>
        )}

        <label className="ui-cb-field">
          <span>Computed Discount Applied</span>
          <input
            type="text"
            readOnly
            className="tabular-nums"
            value={formatCurrencyINR(totals.discountAmount)}
          />
          {errors.discount ? <small className="ui-cb-err">{errors.discount}</small> : null}
        </label>

        {form.discountType !== 'NONE' && totals.discountAmount > 0 ? (
          <label className="ui-cb-field is-span-3">
            <span>
              Discount / Adjustment Reason <em>*</em>
            </span>
            <input
              type="text"
              disabled={isEditIssued}
              value={form.adjustmentReason}
              onChange={(e) => onChange('adjustmentReason', e.target.value)}
              placeholder="Explain agency rebate or negotiated credit adjustment..."
            />
            {errors.adjustmentReason ? (
              <small className="ui-cb-err">{errors.adjustmentReason}</small>
            ) : null}
          </label>
        ) : null}
      </div>
    </section>
  );
}

export default ClientBillCharges;
