import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Wallet } from 'lucide-react';
import Card from './Card';
import EmptyState from './EmptyState';
import { formatCurrencyINR } from '../utils/formatters';
import './CollectionTrendChart.css';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="ui-rec-trend__tooltip">
      <strong>{item.period}</strong>
      <div className="tabular-nums">{formatCurrencyINR(item.collectedAmount)}</div>
      <div>{item.receiptCount} valid receipt(s)</div>
    </div>
  );
}

export function CollectionTrendChart({ data = [], loading = false }) {
  const hasAnyReceipts = (data || []).some((d) => Number(d.collectedAmount || 0) > 0);

  return (
    <Card
      title="Monthly Collections Trend"
      subtitle="Actual valid receipt transactions over the last 6 months"
      className="ui-rec-trend"
    >
      {loading ? (
        <div className="ui-rec-trend__state">Loading collection trend...</div>
      ) : !hasAnyReceipts ? (
        <EmptyState
          icon={Wallet}
          title="No receipt vouchers in window"
          description="Monthly collections reflect actual Cash/Bank receipt vouchers posted in the last 6 months."
        />
      ) : (
        <div className="ui-rec-trend__chart">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis
                tickFormatter={(v) =>
                  v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`
                }
                tick={{ fontSize: 11, fill: '#64748B' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="collectedAmount"
                name="Collected"
                fill="#16A34A"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export default CollectionTrendChart;
