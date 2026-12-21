import { Lock, TrendingUp } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import './MarginComparison.css';

/**
 * Internal-Only Agency Gross Margin Panel (Section 31).
 * Always compares on consistent TAX-EXCLUSIVE bases; NEVER exposed on Client Invoices
 * or Supplier Bill Record documents, and never labeled final Net Profit.
 */
export function MarginComparison({ comparison }) {
  if (!comparison) return null;

  return (
    <section className="ui-margin-card">
      <div className="ui-margin-card__head">
        <div className="ui-margin-card__title">
          <TrendingUp size={16} />
          <div>
            <h4>Internal Agency Gross Margin Analysis</h4>
            <span>{comparison.revenueBasisLabel} vs Tax-Exclusive Supplier Cost</span>
          </div>
        </div>
        <span className="ui-margin-card__lock">
          <Lock size={12} /> Internal Only · {comparison.statusLabel}
        </span>
      </div>

      <div className="ui-margin-card__grid">
        <div>
          <span>Client Ad Revenue (Excl. Tax)</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(comparison.clientAdvertisementRevenue)}
          </strong>
        </div>
        <div>
          <span>Expected Supplier Cost (RO)</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(comparison.expectedSupplierCost)}
          </strong>
        </div>
        <div>
          <span>Actual Supplier Cost (Net Ad)</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(comparison.actualSupplierCost)}
          </strong>
        </div>
        <div>
          <span>Supplier Cost Variance</span>
          <strong
            className={`tabular-nums ${
              comparison.supplierCostVariance > 0.01
                ? 'is-danger'
                : comparison.supplierCostVariance < -0.01
                  ? 'is-ok'
                  : ''
            }`}
          >
            {comparison.supplierCostVariance > 0 ? '+' : ''}
            {formatCurrencyINR(comparison.supplierCostVariance)}
          </strong>
        </div>
        <div>
          <span>Estimated Gross Margin</span>
          <strong className="tabular-nums">
            {formatCurrencyINR(comparison.estimatedGrossMargin)} ({comparison.estimatedMarginPct}%)
          </strong>
        </div>
        <div>
          <span>Actual Reconciled Gross Margin</span>
          <strong className={`tabular-nums ${comparison.actualGrossMargin >= 0 ? 'is-ok' : 'is-danger'}`}>
            {formatCurrencyINR(comparison.actualGrossMargin)} ({comparison.actualMarginPct}%)
          </strong>
        </div>
      </div>
    </section>
  );
}

export default MarginComparison;
