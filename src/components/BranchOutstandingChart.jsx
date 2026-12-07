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
import { Building2 } from 'lucide-react';
import Card from './Card';
import EmptyState from './EmptyState';
import { formatCurrencyINR } from '../utils/formatters';
import './BranchOutstandingChart.css';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="ui-rec-branch-chart__tooltip">
      <strong>{row.branchId}</strong>
      <div className="tabular-nums">Total Outstanding: {formatCurrencyINR(row.outstandingAmount)}</div>
      <div className="tabular-nums">Overdue: {formatCurrencyINR(row.overdueAmount)}</div>
      <div className="tabular-nums">Not Yet Due: {formatCurrencyINR(row.notDueAmount)}</div>
      <div>{row.invoiceCount} open invoice(s)</div>
    </div>
  );
}

export function BranchOutstandingChart({ data = [], loading = false }) {
  return (
    <Card
      title="Branch-wise Outstanding"
      subtitle="Receivables breakdown across authorized branches (Not Due vs Overdue)"
      className="ui-rec-branch-chart"
    >
      {loading ? (
        <div className="ui-rec-branch-chart__state">Loading branch distribution...</div>
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No branch receivables"
          description="No open client invoice balances found across authorized branches."
        />
      ) : (
        <div className="ui-rec-branch-chart__viz">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="branchId" tick={{ fontSize: 11, fill: '#0F172A' }} />
              <YAxis
                tickFormatter={(v) =>
                  v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`
                }
                tick={{ fontSize: 11, fill: '#64748B' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="notDueAmount"
                name="Not Due / Current"
                stackId="a"
                fill="#16A34A"
                maxBarSize={42}
              />
              <Bar
                dataKey="overdueAmount"
                name="Overdue"
                stackId="a"
                fill="#DC2626"
                radius={[4, 4, 0, 0]}
                maxBarSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export default BranchOutstandingChart;
