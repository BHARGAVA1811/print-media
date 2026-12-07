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
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatShortINR } from '../utils/financialUtils';
import './OutstandingAgingChart.css';

const BAR_COLORS = {
  not_due: '#2563EB',
  '0_30': '#16A34A',
  '31_60': '#D97706',
  '61_90': '#EA580C',
  above_90: '#DC2626',
};

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="ui-aging-chart__tooltip">
      <strong>{item.label}</strong>
      <div className="tabular-nums">
        {formatShortINR(item.amount)} ({item.percentage}%)
      </div>
      <div>{item.invoiceCount} outstanding invoice(s)</div>
    </div>
  );
}

export function OutstandingAgingChart({
  aging = { totalOutstanding: 0, cutoffDate: '', buckets: [] },
  loading = false,
}) {
  const { totalOutstanding = 0, cutoffDate = '', buckets = [] } = aging || {};

  return (
    <Card
      title="Outstanding Receivables Aging"
      subtitle={`Invoice balances as of ${formatDateDDMMYYYY(cutoffDate)} · Demo aging buckets`}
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
      ) : totalOutstanding === 0 ? (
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
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => (v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${v}`)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={134}
                  tick={{ fontSize: 11, fill: '#0F172A' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={22}>
                  {buckets.map((b) => (
                    <Cell key={b.key} fill={BAR_COLORS[b.key] || '#2563EB'} />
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
                    style={{ backgroundColor: BAR_COLORS[b.key] }}
                  />
                  <span>{b.label}</span>
                </span>
                <span className="ui-aging-chart__row-meta tabular-nums">
                  {b.invoiceCount} inv &middot; {b.percentage}%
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
