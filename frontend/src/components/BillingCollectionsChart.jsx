import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import Card from './Card';
import EmptyState from './EmptyState';
import DashboardErrorState from './DashboardErrorState';
import { formatShortINR } from '../utils/financialUtils';
import './BillingCollectionsChart.css';

function formatAxisLakhs(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num === 0) return '₹0';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(0)}K`;
  return `${sign}₹${abs}`;
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="ui-bc-chart__tooltip">
      <div className="ui-bc-chart__tooltip-title">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="ui-bc-chart__tooltip-row">
          <span className="ui-bc-chart__swatch" style={{ backgroundColor: entry.color }} />
          <span>{entry.name}:</span>
          <strong className="tabular-nums">{formatShortINR(entry.value)}</strong>
        </div>
      ))}
    </div>
  );
}

export function BillingCollectionsChart({
  data = [],
  totalBilling = null,
  totalCollections = null,
  loading = false,
  error = '',
  onRetry,
}) {
  const series = Array.isArray(data) ? data : [];
  const hasAnyValue = series.some(
    (d) => Number(d.billing || 0) !== 0 || Number(d.collections || 0) !== 0
  );
  const resolvedTotalBilling =
    totalBilling !== null && totalBilling !== undefined && Number.isFinite(Number(totalBilling))
      ? Number(totalBilling)
      : series.reduce((s, d) => s + Number(d.billing || 0), 0);
  const resolvedTotalCollections =
    totalCollections !== null &&
    totalCollections !== undefined &&
    Number.isFinite(Number(totalCollections))
      ? Number(totalCollections)
      : series.reduce((s, d) => s + Number(d.collections || 0), 0);

  return (
    <Card
      title="Billing vs Collections"
      subtitle="Client billing compared against cash receipt collections"
      headerActions={
        !error && (
          <div className="ui-bc-chart__totals">
            <span className="tabular-nums">
              Billed: <strong>{formatShortINR(resolvedTotalBilling)}</strong>
            </span>
            <span className="tabular-nums">
              Collected: <strong>{formatShortINR(resolvedTotalCollections)}</strong>
            </span>
          </div>
        )
      }
      className="ui-bc-chart"
    >
      {loading ? (
        <div className="ui-bc-chart__loading">Loading chart data...</div>
      ) : error ? (
        <DashboardErrorState
          title="Unable to load billing vs collections"
          message={error}
          onRetry={onRetry}
        />
      ) : !hasAnyValue ? (
        <EmptyState
          icon={BarChart3}
          title="No billing or collections in period"
          description="Try widening the date range or selecting a different branch or financial year."
        />
      ) : (
        <div className="ui-bc-chart__box">
          <ResponsiveContainer width="100%" height={275}>
            <BarChart data={series} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#756582' }} />
              <YAxis
                tickFormatter={formatAxisLakhs}
                tick={{ fontSize: 12, fill: '#756582' }}
                width={62}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="billing"
                name="Client Billing"
                fill="#7C3AED"
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
              />
              <Bar
                dataKey="collections"
                name="Collections"
                fill="#047857"
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export default BillingCollectionsChart;
