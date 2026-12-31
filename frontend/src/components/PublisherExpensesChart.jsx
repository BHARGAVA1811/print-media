import { Link } from 'react-router-dom';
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
import { ArrowRight, Building2 } from 'lucide-react';
import Button from './Button';
import Card from './Card';
import EmptyState from './EmptyState';
import DashboardErrorState from './DashboardErrorState';
import { formatShortINR } from '../utils/financialUtils';
import './PublisherExpensesChart.css';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="ui-pub-chart__tooltip">
      <div className="ui-pub-chart__tooltip-title">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="ui-pub-chart__tooltip-row">
          <span className="ui-pub-chart__swatch" style={{ backgroundColor: entry.color }} />
          <span>{entry.name}:</span>
          <strong className="tabular-nums">{formatShortINR(entry.value)}</strong>
        </div>
      ))}
    </div>
  );
}

export function PublisherExpensesChart({
  expenses = null,
  loading = false,
  error = '',
  onRetry,
}) {
  const printTotal = Number(expenses?.printTotal ?? 0);
  const electronicTotal = Number(expenses?.electronicTotal ?? 0);
  const combinedTotal = Number(expenses?.combinedTotal ?? 0);
  const series = Array.isArray(expenses?.series) ? expenses.series : [];
  const hasAny = series.some(
    (d) => Number(d.printExpense || 0) !== 0 || Number(d.electronicExpense || 0) !== 0
  );

  return (
    <Card
      title="Publisher & Channel Expenses"
      subtitle="Monthly Print publisher bills vs Electronic channel bills (separate from payables)"
      headerActions={
        <Link to="/billing/publisher-bills">
          <Button variant="outline" size="sm" icon={ArrowRight} iconPosition="right">
            View Publisher Bills
          </Button>
        </Link>
      }
      className="ui-pub-chart"
    >
      {loading ? (
        <div className="ui-pub-chart__loading">Loading expense breakdown...</div>
      ) : error ? (
        <DashboardErrorState
          title="Unable to load publisher expenses"
          message={error}
          onRetry={onRetry}
        />
      ) : !hasAny ? (
        <EmptyState
          icon={Building2}
          title="No publisher or channel bills in period"
          description="Supplier expense totals appear when publisher or channel bills are recorded."
        />
      ) : (
        <div className="ui-pub-chart__content">
          <div className="ui-pub-chart__summary">
            <div className="ui-pub-chart__metric">
              <span>Print Publisher Bills</span>
              <strong className="tabular-nums">{formatShortINR(printTotal)}</strong>
            </div>
            <div className="ui-pub-chart__metric">
              <span>Electronic Channel Bills</span>
              <strong className="tabular-nums">{formatShortINR(electronicTotal)}</strong>
            </div>
            <div className="ui-pub-chart__metric ui-pub-chart__metric--total">
              <span>Total Expense Value</span>
              <strong className="tabular-nums">{formatShortINR(combinedTotal)}</strong>
            </div>
          </div>

          <div className="ui-pub-chart__box">
            <ResponsiveContainer width="100%" height={235}>
              <BarChart data={series} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#756582' }} />
                <YAxis
                  tickFormatter={(v) => (v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${v}`)}
                  tick={{ fontSize: 11, fill: '#756582' }}
                  width={58}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="printExpense"
                  name="Print Publishers"
                  fill="#7C3AED"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="electronicExpense"
                  name="Electronic Channels"
                  fill="#B794F6"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Card>
  );
}

export default PublisherExpensesChart;
