import { formatCurrencyINR } from '../utils/formatters';
import './SupplierBillCharges.css';

export function SupplierBillCharges({
  mediaType = 'Print',
  form,
  totals,
  isLocked = false,
  errors = {},
  onChange,
}) {
  const isElectronic = mediaType === 'Electronic';

  return (
    <section className="ui-sb-charges-card">
      <div className="ui-sb-charges-card__head">
        <div>
          <h3>Section B — Supplier Discounts &amp; Additional Charges</h3>
          <p>
            {isElectronic
              ? 'Preserves legacy Gross, Discount, Misc. Charges, and Education Cess (legacy cess defaults to ₹0 unless explicitly enabled).'
              : 'Preserves legacy Amount, Bold/Tick (undocumented legacy field), Trade Discount, Additional Discount (sequential or gross base), and Box & Postage.'}
          </p>
        </div>
      </div>

      <div className="ui-sb-charges-grid">
        <label className="ui-sb-field">
          <span>{isElectronic ? 'Gross Media Amount' : 'Actual Gross Publisher Amount'}</span>
          <input
            type="text"
            readOnly
            className="tabular-nums is-emphasis"
            value={formatCurrencyINR(totals.actualGrossAmount)}
          />
        </label>

        {!isElectronic ? (
          <label className="ui-sb-field">
            <span>Bold / Tick (Legacy Unmapped Field)</span>
            <input
              type="text"
              disabled={isLocked}
              value={form.boldTickFlag}
              onChange={(e) => onChange('boldTickFlag', e.target.value)}
              placeholder="Preserved for legacy records only"
            />
            <small className="ui-sb-note">Requires client confirmation; does not alter tax/totals.</small>
          </label>
        ) : null}

        <label className="ui-sb-field">
          <span>{isElectronic ? 'Discount Type' : 'Trade Discount Type'}</span>
          <select
            disabled={isLocked}
            value={form.tradeDiscountType}
            onChange={(e) => onChange('tradeDiscountType', e.target.value)}
          >
            <option value="NONE">No Discount</option>
            <option value="PERCENTAGE">Percentage (%)</option>
            <option value="FIXED">Fixed Amount (₹)</option>
          </select>
        </label>

        {form.tradeDiscountType === 'PERCENTAGE' ? (
          <label className="ui-sb-field">
            <span>{isElectronic ? 'Discount %' : 'Trade Disc. %'}</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              disabled={isLocked}
              value={form.tradeDiscountPercentage}
              onChange={(e) => onChange('tradeDiscountPercentage', e.target.value)}
            />
          </label>
        ) : form.tradeDiscountType === 'FIXED' ? (
          <label className="ui-sb-field">
            <span>{isElectronic ? 'Fixed Discount (₹)' : 'Fixed Trade Discount (₹)'}</span>
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={isLocked}
              value={form.tradeDiscountAmountInput}
              onChange={(e) => onChange('tradeDiscountAmountInput', e.target.value)}
            />
          </label>
        ) : (
          <label className="ui-sb-field">
            <span>{isElectronic ? 'Computed Discount' : 'Computed Trade Discount'}</span>
            <input type="text" readOnly value={formatCurrencyINR(totals.tradeDiscountAmount)} />
          </label>
        )}

        {!isElectronic ? (
          <>
            <label className="ui-sb-field">
              <span>Additional Discount Type</span>
              <select
                disabled={isLocked}
                value={form.additionalDiscountType}
                onChange={(e) => onChange('additionalDiscountType', e.target.value)}
              >
                <option value="NONE">No Additional Discount</option>
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (₹)</option>
              </select>
            </label>

            {form.additionalDiscountType === 'PERCENTAGE' ? (
              <label className="ui-sb-field">
                <span>Addl. Disc. %</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  disabled={isLocked}
                  value={form.additionalDiscountPercentage}
                  onChange={(e) => onChange('additionalDiscountPercentage', e.target.value)}
                />
              </label>
            ) : form.additionalDiscountType === 'FIXED' ? (
              <label className="ui-sb-field">
                <span>Fixed Addl. Discount (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={isLocked}
                  value={form.additionalDiscountAmountInput}
                  onChange={(e) => onChange('additionalDiscountAmountInput', e.target.value)}
                />
              </label>
            ) : (
              <label className="ui-sb-field">
                <span>Computed Additional Discount</span>
                <input
                  type="text"
                  readOnly
                  value={formatCurrencyINR(totals.additionalDiscountAmount)}
                />
              </label>
            )}

            <label className="ui-sb-field">
              <span>Addl. Discount Base</span>
              <select
                disabled={isLocked}
                value={form.addlDiscountBase}
                onChange={(e) => onChange('addlDiscountBase', e.target.value)}
              >
                <option value="AFTER_TRADE">Sequential (After Trade Discount)</option>
                <option value="GROSS">Gross Publisher Amount</option>
              </select>
            </label>

            <label className="ui-sb-field">
              <span>Box &amp; Postage (₹)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={isLocked}
                value={form.boxAndPostage}
                onChange={(e) => onChange('boxAndPostage', e.target.value)}
              />
              {errors.boxAndPostage ? (
                <small className="ui-sb-err">{errors.boxAndPostage}</small>
              ) : null}
            </label>
          </>
        ) : (
          <label className="ui-sb-field">
            <span>Misc. Charges (₹)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={isLocked}
              value={form.miscellaneousCharges}
              onChange={(e) => onChange('miscellaneousCharges', e.target.value)}
            />
          </label>
        )}

        <label className="ui-sb-field">
          <span>Other Charges (₹)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            disabled={isLocked}
            value={form.otherCharges}
            onChange={(e) => onChange('otherCharges', e.target.value)}
          />
        </label>
      </div>
    </section>
  );
}

export default SupplierBillCharges;
