import { SUPPORTED_TAX_RATES } from '../utils/clientBillCalculationUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './ClientBillTaxSection.css';

export function ClientBillTaxSection({
  form,
  totals,
  isEditIssued = false,
  onChange,
}) {
  const tb = totals.taxBreakdown || {};

  return (
    <section className="ui-cb-tax-card">
      <div className="ui-cb-tax-card__head">
        <div>
          <h3>Section C — GST / IGST Configuration (Provisional Rules)</h3>
          <p>
            Explicitly choose Intra-State (CGST + SGST) or Inter-State (IGST) based on confirmed
            Place of Supply. CGST, SGST, and IGST are never applied simultaneously to the same
            taxable base.
          </p>
        </div>
      </div>

      <div className="ui-cb-tax-grid">
        <div className="ui-cb-field">
          <span>Tax Regime / Treatment</span>
          <div className="ui-cb-tax-radios" role="radiogroup" aria-label="Tax treatment">
            <label className={`ui-cb-radio ${form.taxType === 'GST' ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="cb-tax-type"
                value="GST"
                disabled={isEditIssued}
                checked={form.taxType === 'GST'}
                onChange={() => onChange('taxType', 'GST')}
              />
              <span>GST (CGST + SGST)</span>
            </label>
            <label className={`ui-cb-radio ${form.taxType === 'IGST' ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="cb-tax-type"
                value="IGST"
                disabled={isEditIssued}
                checked={form.taxType === 'IGST'}
                onChange={() => onChange('taxType', 'IGST')}
              />
              <span>IGST</span>
            </label>
            <label className={`ui-cb-radio ${form.taxType === 'EXEMPT' ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="cb-tax-type"
                value="EXEMPT"
                disabled={isEditIssued}
                checked={form.taxType === 'EXEMPT'}
                onChange={() => onChange('taxType', 'EXEMPT')}
              />
              <span>Exempt (0%)</span>
            </label>
          </div>
        </div>

        <label className="ui-cb-field">
          <span>Configured Tax Rate (%)</span>
          <div className="ui-cb-rate-row">
            <select
              disabled={isEditIssued || form.taxType === 'EXEMPT'}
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
              disabled={isEditIssued || form.taxType === 'EXEMPT'}
              value={form.taxType === 'EXEMPT' ? 0 : form.taxPercentage}
              onChange={(e) => onChange('taxPercentage', e.target.value)}
            />
          </div>
        </label>

        <label className="ui-cb-field">
          <span>Computed Tax Amount</span>
          <input
            type="text"
            readOnly
            className="tabular-nums is-bold"
            value={formatCurrencyINR(totals.taxAmount)}
          />
          <small className="ui-cb-note">
            {form.taxType === 'IGST'
              ? `IGST ${tb.igstRate || 0}% = ${formatCurrencyINR(tb.igstAmount)}`
              : form.taxType === 'EXEMPT'
                ? 'Exempt supply · ₹0.00'
                : `CGST ${tb.cgstRate || 0}% (${formatCurrencyINR(tb.cgstAmount)}) + SGST ${tb.sgstRate || 0}% (${formatCurrencyINR(tb.sgstAmount)})`}
          </small>
        </label>
      </div>

      <label className="ui-cb-roundoff-check">
        <input
          type="checkbox"
          disabled={isEditIssued}
          checked={Boolean(form.roundOffEnabled)}
          onChange={(e) => onChange('roundOffEnabled', e.target.checked)}
        />
        <span>Apply standard nearest-Rupee Round Off on Grand Total</span>
      </label>
    </section>
  );
}

export default ClientBillTaxSection;
