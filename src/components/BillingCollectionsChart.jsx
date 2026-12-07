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
import { formatShortINR } from '../utils/financialUtils';
import './BillingCollectionsChart.css';

function formatAxisLakhs(val) {
  const num = Number(val || 0);
  if (num === 0) return '₹0';
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(0)}K`;
  return `₹${num}`;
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

export function BillingCollectionsChart({ data = [], loading = false }) {
  const hasAnyValue = data.some((d) => d.billing > 0 || d.collections > 0);
  const totalBilling = data.reduce((s, d) => s + Number(d.billing || 0), 0);
  const totalCollections = data.reduce((s, d) => s + Number(d.collections || 0), 0);

  return (
    <Card
      title="Billing vs Collections"
      subtitle="Client billing compared against cash receipt collections"
      headerActions={
        <div className="ui-bc-chart__totals">
          <span className="tabular-nums">
            Billed: <strong>{formatShortINR(totalBilling)}</strong>
          </span>
          <span className="tabular-nums">
            Collected: <strong>{formatShortINR(totalCollections)}</strong>
          </span>
        </div>
      }
      className="ui-bc-chart"
    >
      {loading ? (
        <div className="ui-bc-chart__loading">Loading chart data...</div>
      ) : !hasAnyValue ? (
        <EmptyState
          icon={BarChart3}
          title="No billing or collections in period"
          description="Try widening the date range or selecting a different branch or financial year."
        />
      ) : (
        <div className="ui-bc-chart__box">
          <ResponsiveContainer width="100%" height={275}>
            <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis
                tickFormatter={formatAxisLakhs}
                tick={{ fontSize: 12, fill: '#64748B' }}
                width={62}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="billing"
                name="Client Billing"
                fill="#2563EB"
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
              />
              <Bar
                dataKey="collections"
                name="Collections"
                fill="#93C5FD"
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
