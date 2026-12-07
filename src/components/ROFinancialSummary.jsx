import { Info } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import './ROFinancialSummary.css';

export function ROFinancialSummary({
  mediaType = 'Print',
  totals = {},
  entries = [],
  sourceType = 'DIRECT',
}) {
  const isElectronic = mediaType === 'Electronic';
  const supplierLabel = isElectronic ? 'Total Media Company Value' : 'Total Publisher Value';
  const supplierValue = isElectronic
    ? totals.totalMediaCompanyValue || 0
    : totals.totalPublisherValue || 0;
  const margin = totals.estimatedGrossMargin || 0;

  const origClientSum = entries.reduce(
    (s, e) => s + Number(e.originalClientValue ?? e.clientValue ?? 0),
    0
  );
  const clientVariance = (totals.totalClientValue || 0) - origClientSum;

  return (
    <section className="ui-ro-summary" aria-label="Release Order Financial Summary">
      <div className="ui-ro-summary__head">
        <div>
          <h3 className="ui-ro-summary__title">
            {isElectronic
              ? 'Electronic Media Release Order Financial Summary'
              : 'Print Media Release Order Financial Summary'}
          </h3>
          <p className="ui-ro-summary__note">
            <Info size={13} />
            <span>
              Reuses Phase 5 booking formulas. Release Orders do not automatically post GST or
              accounting vouchers and never overwrite the source Order Form.
            </span>
          </p>
        </div>
        {sourceType === 'ORDER_FORM' && Math.abs(clientVariance) > 0.01 ? (
          <div className="ui-ro-summary__variance">
            Audit Variance vs Original Booking:{' '}
            <strong>
              {clientVariance >= 0 ? '+' : ''}
              {formatCurrencyINR(clientVariance)}
            </strong>
          </div>
        ) : null}
      </div>

      <div className="ui-ro-summary__grid">
        <div className="ui-ro-summary__item">
          <span>{isElectronic ? 'Total Telecast Entries' : 'Total Publication Entries'}</span>
          <strong>{totals.totalEntries || 0}</strong>
        </div>

        {isElectronic ? (
          <>
            <div className="ui-ro-summary__item">
              <span>Total Client Duration</span>
              <strong className="tabular-nums">{totals.totalClientDuration || 0} sec</strong>
            </div>
            <div className="ui-ro-summary__item">
              <span>Total Media Co. Duration</span>
              <strong className="tabular-nums">{totals.totalMediaCompanyDuration || 0} sec</strong>
            </div>
          </>
        ) : (
          <>
            <div className="ui-ro-summary__item">
              <span>Advertisement Base Value</span>
              <strong className="tabular-nums">{formatCurrencyINR(totals.totalBaseValue || 0)}</strong>
            </div>
            <div className="ui-ro-summary__item">
              <span>Total Extra Charges</span>
              <strong className="tabular-nums">
                {formatCurrencyINR(totals.totalExtraCharges || 0)}
              </strong>
            </div>
          </>
        )}

        <div className="ui-ro-summary__item">
          <span>Total Design Charges</span>
          <strong className="tabular-nums">{formatCurrencyINR(totals.totalDesignCharges || 0)}</strong>
        </div>

        <div className="ui-ro-summary__item ui-ro-summary__item--highlight">
          <span>Total Client Value</span>
          <strong className="tabular-nums">{formatCurrencyINR(totals.totalClientValue || 0)}</strong>
        </div>

        <div className="ui-ro-summary__item">
          <span>{supplierLabel}</span>
          <strong className="tabular-nums">{formatCurrencyINR(supplierValue)}</strong>
        </div>

        <div className={`ui-ro-summary__item ui-ro-summary__item--margin ${margin < 0 ? 'is-neg' : ''}`}>
          <span>Estimated Gross Margin</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(margin)} ({totals.estimatedMarginPercent || 0}%)
          </strong>
        </div>
      </div>
    </section>
  );
}

export default ROFinancialSummary;
