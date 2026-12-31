import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Clock } from 'lucide-react';
import Button from './Button';
import Card from './Card';
import EmptyState from './EmptyState';
import DashboardErrorState from './DashboardErrorState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatShortINR } from '../utils/financialUtils';
import './OutstandingAgingChart.css';

const BAR_COLORS = {
  not_due: '#7C3AED',
  '0_30': '#047857',
  '31_60': '#D97706',
  '61_90': '#EA580C',
  above_90: '#DC2626',
};

const TONE_FALLBACK_COLORS = {
  info: '#7C3AED',
  success: '#047857',
  warning: '#D97706',
  danger: '#DC2626',
};

function resolveBucketColor(bucket) {
  return BAR_COLORS[bucket?.key] || TONE_FALLBACK_COLORS[bucket?.tone] || '#7C3AED';
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="ui-aging-chart__tooltip">
      <strong>{item.label}</strong>
      <div className="tabular-nums">
        {formatShortINR(item.amount)} ({Number.isFinite(Number(item.percentage)) ? item.percentage : 0}%)
      </div>
      <div>{Number(item.invoiceCount || 0)} outstanding invoice(s)</div>
    </div>
  );
}

export function OutstandingAgingChart({
  aging = null,
  loading = false,
  error = '',
  onRetry,
}) {
  const totalOutstanding = Number(aging?.totalOutstanding ?? 0);
  const cutoffDate = aging?.cutoffDate || '';
  const buckets = Array.isArray(aging?.buckets) ? aging.buckets : [];
  const formattedCutoff = cutoffDate ? formatDateDDMMYYYY(cutoffDate) : '';
  const subtitle = formattedCutoff
    ? `Invoice balances as of ${formattedCutoff}`
    : 'Outstanding client invoice aging buckets';

  return (
    <Card
      title="Outstanding Receivables Aging"
      subtitle={subtitle}
      headerActions={
        <Link to="/billing/recovery/outstanding-statement">
          <Button variant="outline" size="sm" icon={ArrowRight} iconPosition="right">
            View Outstanding Statement
          </Button>
        </Link>
      }
      className="ui-aging-chart"
    >
      {loading ? (
        <div className="ui-aging-chart__loading">Calculating aging buckets...</div>
      ) : error ? (
        <DashboardErrorState
          title="Unable to load outstanding aging"
          message={error}
          onRetry={onRetry}
        />
      ) : totalOutstanding === 0 && buckets.every((b) => Number(b.amount || 0) === 0) ? (
        <EmptyState
          icon={Clock}
          title="No outstanding receivables"
          description="All client invoices up to the selected cutoff date are settled."
        />
      ) : (
        <div className="ui-aging-chart__content">
          <div className="ui-aging-chart__summary-bar">
            <span>Total Outstanding Receivables</span>
            <strong className="tabular-nums">{formatShortINR(totalOutstanding)}</strong>
          </div>

          <div className="ui-aging-chart__bar-box">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={buckets}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => (v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${v}`)}
                  tick={{ fontSize: 11, fill: '#756582' }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={134}
                  tick={{ fontSize: 11, fill: '#251638' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={22}>
                  {buckets.map((b) => (
                    <Cell key={b.key} fill={resolveBucketColor(b)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <ul className="ui-aging-chart__list">
            {buckets.map((b) => (
              <li key={b.key} className="ui-aging-chart__row">
                <span className="ui-aging-chart__row-label">
                  <span
                    className="ui-aging-chart__dot"
                    style={{ backgroundColor: resolveBucketColor(b) }}
                  />
                  <span>{b.label}</span>
                </span>
                <span className="ui-aging-chart__row-meta tabular-nums">
                  {Number(b.invoiceCount || 0)} inv &middot;{' '}
                  {Number.isFinite(Number(b.percentage)) ? b.percentage : 0}%
                </span>
                <strong className="ui-aging-chart__row-amt tabular-nums">
                  {formatShortINR(b.amount)}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export default OutstandingAgingChart;
