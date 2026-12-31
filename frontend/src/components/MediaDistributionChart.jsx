import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';
import Card from './Card';
import EmptyState from './EmptyState';
import DashboardErrorState from './DashboardErrorState';
import { formatShortINR } from '../utils/financialUtils';
import './MediaDistributionChart.css';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="ui-media-chart__tooltip">
      <strong>{item.name}</strong>
      <div className="tabular-nums">
        {formatShortINR(item.value)} ({Number.isFinite(Number(item.percentage)) ? item.percentage : 0}%)
      </div>
    </div>
  );
}

export function MediaDistributionChart({
  distribution = null,
  loading = false,
  error = '',
  onRetry,
}) {
  const total = Number(distribution?.total ?? 0);
  const items = Array.isArray(distribution?.items) ? distribution.items : [];

  return (
    <Card
      title="Media Distribution"
      subtitle="Share of Print vs Electronic client billing"
      className="ui-media-chart"
    >
      {loading ? (
        <div className="ui-media-chart__loading">Loading media distribution...</div>
      ) : error ? (
        <DashboardErrorState
          title="Unable to load media distribution"
          message={error}
          onRetry={onRetry}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={PieIcon}
          title="No client billing records found"
          description="Media category shares appear once client invoices exist for the selected scope."
        />
      ) : (
        <div className="ui-media-chart__layout">
          <div className="ui-media-chart__ring">
            <ResponsiveContainer width="100%" height={230}>
              <PieChart>
                <Pie
                  data={items}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {items.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="ui-media-chart__center">
              <span className="ui-media-chart__center-label">Total Billing</span>
              <strong className="ui-media-chart__center-val tabular-nums">
                {formatShortINR(total)}
              </strong>
            </div>
          </div>

          <div className="ui-media-chart__legend">
            {items.map((item) => (
              <div key={item.name} className="ui-media-chart__legend-item">
                <div className="ui-media-chart__legend-head">
                  <span
                    className="ui-media-chart__dot"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="ui-media-chart__legend-name">{item.name}</span>
                  <span className="ui-media-chart__pct tabular-nums">
                    {Number.isFinite(Number(item.percentage)) ? item.percentage : 0}%
                  </span>
                </div>
                <strong className="ui-media-chart__legend-val tabular-nums">
                  {formatShortINR(item.value)}
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export default MediaDistributionChart;
