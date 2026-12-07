import { AlertTriangle, Calculator } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import { amountToIndianWords } from '../utils/clientBillCalculationUtils';
import './ClientBillFinancialSummary.css';

export function ClientBillFinancialSummary({
  totals,
  previousDue = null,
  showAccountProjection = false,
}) {
  const tb = totals.taxBreakdown || {};
  const projectedAccountTotal =
    previousDue !== null && Number.isFinite(Number(previousDue))
      ? Number(previousDue) + Number(totals.grandTotal || 0)
      : null;

  return (
    <aside className="ui-cb-fin-summary">
      <div className="ui-cb-fin-summary__head">
        <Calculator size={17} />
        <div>
          <h3>Invoice Financial Summary</h3>
          <span>
            {totals.selectedROCount} RO(s) · {totals.selectedEntryCount} Entry(ies)
          </span>
        </div>
      </div>

      {totals.hasBillValueDrift ? (
        <div className="ui-cb-fin-summary__warn">
          <AlertTriangle size={14} />
          <span>Bill Value does not match selected RO components.</span>
        </div>
      ) : null}

      <dl className="ui-cb-fin-summary__rows">
        <div>
          <dt>Advertisement Base Value</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.advertisementBaseValue)}</dd>
        </div>
        <div>
          <dt>Extra Charges</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.extraCharges)}</dd>
        </div>
        <div className="is-subtotal">
          <dt>Bill Value</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.billValue)}</dd>
        </div>
        <div>
          <dt>Design Charges</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.designCharges)}</dd>
        </div>
        <div>
          <dt>Other Charges</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.otherCharges)}</dd>
        </div>
        <div className="is-subtotal">
          <dt>Gross Amount</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.grossAmount)}</dd>
        </div>
        <div>
          <dt>
            Discount{totals.discountPercentage > 0 ? ` (${totals.discountPercentage}%)` : ''}
          </dt>
          <dd className="tabular-nums is-neg">
            {totals.discountAmount > 0 ? `-${formatCurrencyINR(totals.discountAmount)}` : formatCurrencyINR(0)}
          </dd>
        </div>
        <div className="is-subtotal">
          <dt>Taxable Value</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.taxableValue)}</dd>
        </div>

        {totals.taxType === 'IGST' ? (
          <div>
            <dt>IGST ({tb.igstRate ?? totals.taxPercentage}%)</dt>
            <dd className="tabular-nums">{formatCurrencyINR(tb.igstAmount ?? totals.taxAmount)}</dd>
          </div>
        ) : totals.taxType === 'EXEMPT' ? (
          <div>
            <dt>Tax (Exempt 0%)</dt>
            <dd className="tabular-nums">{formatCurrencyINR(0)}</dd>
          </div>
        ) : (
          <>
            <div>
              <dt>CGST ({tb.cgstRate ?? (totals.taxPercentage || 0) / 2}%)</dt>
              <dd className="tabular-nums">{formatCurrencyINR(tb.cgstAmount || 0)}</dd>
            </div>
            <div>
              <dt>SGST ({tb.sgstRate ?? (totals.taxPercentage || 0) / 2}%)</dt>
              <dd className="tabular-nums">{formatCurrencyINR(tb.sgstAmount || 0)}</dd>
            </div>
          </>
        )}

        <div>
          <dt>Round Off</dt>
          <dd className="tabular-nums">
            {totals.roundOff > 0 ? '+' : ''}
            {formatCurrencyINR(totals.roundOff)}
          </dd>
        </div>
      </dl>

      <div className="ui-cb-fin-summary__grand">
        <span>Invoice Grand Total</span>
        <strong className="tabular-nums">{formatCurrencyINR(totals.grandTotal)}</strong>
      </div>

      <p className="ui-cb-fin-summary__words">{amountToIndianWords(totals.grandTotal)}</p>

      {showAccountProjection && projectedAccountTotal !== null ? (
        <div className="ui-cb-fin-summary__account-due">
          <div>
            <span>Previous Open Dues (Separate)</span>
            <strong className="tabular-nums">{formatCurrencyINR(previousDue)}</strong>
          </div>
          <div>
            <span>Total Account Outstanding After Bill</span>
            <strong className="tabular-nums">{formatCurrencyINR(projectedAccountTotal)}</strong>
          </div>
        </div>
      ) : null}
    </aside>
  );
}

export default ClientBillFinancialSummary;
