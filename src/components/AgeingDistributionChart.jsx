import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Clock, PieChart as PieIcon } from 'lucide-react';
import Card from './Card';
import EmptyState from './EmptyState';
import { formatCurrencyINR } from '../utils/formatters';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import './AgeingDistributionChart.css';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="ui-rec-ageing-chart__tooltip">
      <strong>{item.label}</strong>
      <div className="tabular-nums">
        {formatCurrencyINR(item.amount)} ({item.percentage}%)
      </div>
      <div>{item.invoiceCount} invoice(s)</div>
    </div>
  );
}

export function AgeingDistributionChart({
  title = 'Outstanding Ageing Distribution',
  ageing = { totalOutstanding: 0, asOnDate: '', buckets: [] },
  loading = false,
  headerActions = null,
}) {
  const [chartMode, setChartMode] = useState('bar'); // 'bar' | 'donut'
  const { totalOutstanding = 0, asOnDate = '', buckets = [] } = ageing || {};
  const nonZeroBuckets = buckets.filter((b) => b.amount > 0);

  return (
    <Card
      title={title}
      subtitle={`Active receivables as on ${formatDateDDMMYYYY(asOnDate)}`}
      headerActions={
        <div className="ui-rec-ageing-chart__controls">
          <div className="ui-rec-ageing-chart__toggle" role="group" aria-label="Chart Type">
            <button
              type="button"
              className={chartMode === 'bar' ? 'is-active' : ''}
              onClick={() => setChartMode('bar')}
              title="Bar Chart"
            >
              <BarChart3 size={14} /> Bar
            </button>
            <button
              type="button"
              className={chartMode === 'donut' ? 'is-active' : ''}
              onClick={() => setChartMode('donut')}
              title="Donut Chart"
            >
              <PieIcon size={14} /> Donut
            </button>
          </div>
          {headerActions}
        </div>
      }
      className="ui-rec-ageing-chart"
    >
      {loading ? (
        <div className="ui-rec-ageing-chart__empty">Calculating ageing distribution...</div>
      ) : totalOutstanding === 0 ? (
        <EmptyState
          icon={Clock}
          title="No outstanding receivables"
          description="No unpaid client invoices exist in this reporting scope."
        />
      ) : (
        <div className="ui-rec-ageing-chart__body">
          <div className="ui-rec-ageing-chart__viz">
            <ResponsiveContainer width="100%" height={220}>
              {chartMode === 'donut' ? (
                <PieChart>
                  <Pie
                    data={nonZeroBuckets}
                    dataKey="amount"
                    nameKey="label"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={2}
                  >
                    {nonZeroBuckets.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              ) : (
                <BarChart
                  data={buckets}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEE7F7" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) =>
                      v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`
                    }
                    tick={{ fontSize: 11, fill: '#756582' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={140}
                    tick={{ fontSize: 11, fill: '#251638' }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={20}>
                    {buckets.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          <ul className="ui-rec-ageing-chart__legend">
            {buckets.map((b) => (
              <li key={b.key} className="ui-rec-ageing-chart__row">
                <span className="ui-rec-ageing-chart__label">
                  <span
                    className="ui-rec-ageing-chart__swatch"
                    style={{ backgroundColor: b.color }}
                  />
                  <span>{b.label}</span>
                </span>
                <span className="ui-rec-ageing-chart__meta tabular-nums">
                  {b.invoiceCount} inv · {b.percentage}%
                </span>
                <strong className="ui-rec-ageing-chart__amt tabular-nums">
                  {formatCurrencyINR(b.amount)}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export default AgeingDistributionChart;
