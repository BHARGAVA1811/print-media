import { Calculator } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import { amountToIndianWords } from '../utils/clientBillCalculationUtils';
import './SupplierBillFinancialSummary.css';

export function SupplierBillFinancialSummary({ mediaType = 'Print', totals }) {
  const isElectronic = mediaType === 'Electronic';
  const tb = totals.taxBreakdown || {};

  return (
    <aside className="ui-sb-summary">
      <div className="ui-sb-summary__head">
        <Calculator size={17} />
        <div>
          <h3>Supplier Payable Summary</h3>
          <span>
            {totals.selectedROCount} RO(s) · {totals.selectedEntryCount} Entry(ies)
          </span>
        </div>
      </div>

      <dl className="ui-sb-summary__rows">
        <div>
          <dt>Expected Cost (RO Baseline)</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.expectedCost)}</dd>
        </div>
        <div>
          <dt>Actual Supplier Gross</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.actualGrossAmount)}</dd>
        </div>
        <div>
          <dt>Cost Variance</dt>
          <dd
            className={`tabular-nums ${
              totals.costVariance > 0.01 ? 'is-danger' : totals.costVariance < -0.01 ? 'is-ok' : ''
            }`}
          >
            {totals.costVariance > 0 ? '+' : ''}
            {formatCurrencyINR(totals.costVariance)}
          </dd>
        </div>

        {!isElectronic ? (
          <>
            <div>
              <dt>Trade Discount</dt>
              <dd className="tabular-nums">-{formatCurrencyINR(totals.tradeDiscountAmount)}</dd>
            </div>
            <div>
              <dt>Additional Discount</dt>
              <dd className="tabular-nums">-{formatCurrencyINR(totals.additionalDiscountAmount)}</dd>
            </div>
            <div>
              <dt>Box &amp; Postage</dt>
              <dd className="tabular-nums">{formatCurrencyINR(totals.boxAndPostage)}</dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>Discount</dt>
              <dd className="tabular-nums">-{formatCurrencyINR(totals.discountAmount)}</dd>
            </div>
            <div>
              <dt>Misc. Charges</dt>
              <dd className="tabular-nums">{formatCurrencyINR(totals.miscellaneousCharges)}</dd>
            </div>
          </>
        )}

        {totals.otherCharges > 0 ? (
          <div>
            <dt>Other Charges</dt>
            <dd className="tabular-nums">{formatCurrencyINR(totals.otherCharges)}</dd>
          </div>
        ) : null}

        <div className="is-sub">
          <dt>Taxable Amount</dt>
          <dd className="tabular-nums">{formatCurrencyINR(totals.taxableAmount)}</dd>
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

        {isElectronic && totals.legacyCessAmount > 0 ? (
          <div>
            <dt>Legacy Education Cess</dt>
            <dd className="tabular-nums">{formatCurrencyINR(totals.legacyCessAmount)}</dd>
          </div>
        ) : null}

        <div>
          <dt>Round Off</dt>
          <dd className="tabular-nums">
            {totals.roundOff > 0 ? '+' : ''}
            {formatCurrencyINR(totals.roundOff)}
          </dd>
        </div>
      </dl>

      <div className="ui-sb-summary__grand">
        <span>Net Payable Amount</span>
        <strong className="tabular-nums">{formatCurrencyINR(totals.netPayable)}</strong>
      </div>

      <p className="ui-sb-summary__words">{amountToIndianWords(totals.netPayable)}</p>
    </aside>
  );
}

export default SupplierBillFinancialSummary;
