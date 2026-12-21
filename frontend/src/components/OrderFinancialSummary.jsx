import { Info } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import './OrderFinancialSummary.css';

export function OrderFinancialSummary({ mediaType = 'Print', totals = {} }) {
  const isElectronic = mediaType === 'Electronic';
  const supplierLabel = isElectronic ? 'Total Media Company Value' : 'Total Publisher Value';
  const supplierValue = isElectronic
    ? totals.totalMediaCompanyValue || 0
    : totals.totalPublisherValue || 0;
  const margin = totals.estimatedGrossMargin || 0;

  return (
    <section className="ui-order-summary" aria-label="Order Financial Summary">
      <div className="ui-order-summary__head">
        <h3 className="ui-order-summary__title">
          {isElectronic
            ? 'Electronic Media Booking Financial Summary'
            : 'Print Media Booking Financial Summary'}
        </h3>
        <p className="ui-order-summary__disclaimer">
          <Info size={13} />
          <span>
            Estimated booking values before GST and unconfirmed adjustments. Confirming an order
            does not generate billing invoices or accounting entries.
          </span>
        </p>
      </div>

      <div className="ui-order-summary__grid">
        <div className="ui-order-summary__item">
          <span>{isElectronic ? 'Total Telecast Entries' : 'Total Publication Entries'}</span>
          <strong>{totals.totalEntries || 0}</strong>
        </div>

        {isElectronic ? (
          <>
            <div className="ui-order-summary__item">
              <span>Total Client Duration</span>
              <strong className="tabular-nums">{totals.totalClientDuration || 0} sec</strong>
            </div>
            <div className="ui-order-summary__item">
              <span>Total Media Co. Duration</span>
              <strong className="tabular-nums">{totals.totalMediaCompanyDuration || 0} sec</strong>
            </div>
          </>
        ) : (
          <div className="ui-order-summary__item">
            <span>Total Extra Charges</span>
            <strong className="tabular-nums">{formatCurrencyINR(totals.totalExtraCharges || 0)}</strong>
          </div>
        )}

        <div className="ui-order-summary__item">
          <span>Total Advertisement Base Value</span>
          <strong className="tabular-nums">{formatCurrencyINR(totals.totalBaseValue || 0)}</strong>
        </div>

        <div className="ui-order-summary__item">
          <span>Total Design Charges</span>
          <strong className="tabular-nums">{formatCurrencyINR(totals.totalDesignCharges || 0)}</strong>
        </div>

        <div className="ui-order-summary__item ui-order-summary__item--highlight">
          <span>Total Client Value (Est.)</span>
          <strong className="tabular-nums">{formatCurrencyINR(totals.totalClientValue || 0)}</strong>
        </div>

        <div className="ui-order-summary__item">
          <span>{supplierLabel} (Est.)</span>
          <strong className="tabular-nums">{formatCurrencyINR(supplierValue)}</strong>
        </div>

        <div
          className={`ui-order-summary__item ui-order-summary__item--margin ${
            !isElectronic ? 'ui-order-summary__item--span2' : ''
          } ${margin < 0 ? 'is-negative' : ''}`}
        >
          <span>Estimated Gross Margin</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(margin)} ({totals.estimatedMarginPercent || 0}%)
          </strong>
        </div>
      </div>
    </section>
  );
}

export default OrderFinancialSummary;
