import { SUPPORTED_TAX_RATES } from '../utils/clientBillCalculationUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './SupplierBillTaxSection.css';

export function SupplierBillTaxSection({
  mediaType = 'Print',
  form,
  totals,
  isLocked = false,
  onChange,
}) {
  const isElectronic = mediaType === 'Electronic';
  const tb = totals.taxBreakdown || {};

  return (
    <section className="ui-sb-tax-card">
      <div className="ui-sb-tax-card__head">
        <div>
          <h3>Section C — GST / IGST &amp; Statutory Classification</h3>
          <p>
            Explicitly choose Intra-State (CGST + SGST) or Inter-State (IGST). Input tax credit
            eligibility is tracked separately from GSTIN presence.
          </p>
        </div>
      </div>

      <div className="ui-sb-tax-grid">
        <div className="ui-sb-field">
          <span>Tax Treatment</span>
          <div className="ui-sb-tax-radios" role="radiogroup">
            <label className={`ui-sb-radio ${form.taxType === 'GST' ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="sb-tax-type"
                value="GST"
                disabled={isLocked}
                checked={form.taxType === 'GST'}
                onChange={() => onChange('taxType', 'GST')}
              />
              <span>GST (CGST + SGST)</span>
            </label>
            <label className={`ui-sb-radio ${form.taxType === 'IGST' ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="sb-tax-type"
                value="IGST"
                disabled={isLocked}
                checked={form.taxType === 'IGST'}
                onChange={() => onChange('taxType', 'IGST')}
              />
              <span>IGST</span>
            </label>
            <label className={`ui-sb-radio ${form.taxType === 'EXEMPT' ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="sb-tax-type"
                value="EXEMPT"
                disabled={isLocked}
                checked={form.taxType === 'EXEMPT'}
                onChange={() => onChange('taxType', 'EXEMPT')}
              />
              <span>Exempt (0%)</span>
            </label>
          </div>
        </div>

        <label className="ui-sb-field">
          <span>Tax Rate (%)</span>
          <div className="ui-sb-rate-row">
            <select
              disabled={isLocked || form.taxType === 'EXEMPT'}
              value={
                SUPPORTED_TAX_RATES.includes(Number(form.taxPercentage))
                  ? String(form.taxPercentage)
                  : 'custom'
              }
              onChange={(e) => {
                if (e.target.value !== 'custom') onChange('taxPercentage', Number(e.target.value));
              }}
            >
              {SUPPORTED_TAX_RATES.map((r) => (
                <option key={r} value={String(r)}>
                  {r}%
                </option>
              ))}
              {!SUPPORTED_TAX_RATES.includes(Number(form.taxPercentage)) ? (
                <option value="custom">Custom ({form.taxPercentage}%)</option>
              ) : null}
            </select>
            <input
              type="number"
              min="0"
              max="40"
              step="0.5"
              disabled={isLocked || form.taxType === 'EXEMPT'}
              value={form.taxType === 'EXEMPT' ? 0 : form.taxPercentage}
              onChange={(e) => onChange('taxPercentage', e.target.value)}
            />
          </div>
        </label>

        <label className="ui-sb-field">
          <span>Calculated Tax Amount</span>
          <input
            type="text"
            readOnly
            className="tabular-nums is-bold"
            value={formatCurrencyINR(totals.taxAmount)}
          />
          <small className="ui-sb-note">
            {form.taxType === 'IGST'
              ? `IGST ${tb.igstRate || 0}% = ${formatCurrencyINR(tb.igstAmount)}`
              : form.taxType === 'EXEMPT'
                ? 'Exempt / Zero Tax'
                : `CGST ${tb.cgstRate || 0}% (${formatCurrencyINR(tb.cgstAmount)}) + SGST ${tb.sgstRate || 0}% (${formatCurrencyINR(tb.sgstAmount)})`}
          </small>
        </label>
      </div>

      {isElectronic ? (
        <div className="ui-sb-cess-box">
          <label className="ui-sb-check">
            <input
              type="checkbox"
              disabled={isLocked}
              checked={Boolean(form.legacyCessEnabled)}
              onChange={(e) => onChange('legacyCessEnabled', e.target.checked)}
            />
            <span>
              Enable Legacy Education Cess (Historical Compatibility Only — NOT a current GST
              charge)
            </span>
          </label>
          {form.legacyCessEnabled ? (
            <div className="ui-sb-cess-inputs">
              <label className="ui-sb-field">
                <span>Legacy Cess Amount (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={isLocked}
                  value={form.legacyCessAmountInput}
                  onChange={(e) => onChange('legacyCessAmountInput', e.target.value)}
                  placeholder="0.00"
                />
              </label>
            </div>
          ) : null}
        </div>
      ) : null}

      <label className="ui-sb-check">
        <input
          type="checkbox"
          disabled={isLocked}
          checked={Boolean(form.roundOffEnabled)}
          onChange={(e) => onChange('roundOffEnabled', e.target.checked)}
        />
        <span>Apply standard nearest-Rupee Round Off on Net Payable</span>
      </label>
    </section>
  );
}

export default SupplierBillTaxSection;
