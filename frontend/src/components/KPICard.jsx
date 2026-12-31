import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  Building,
  Clock,
  FileSpreadsheet,
  FileWarning,
  Hourglass,
  Landmark,
  Receipt,
  Wallet,
} from 'lucide-react';
import { formatNumber } from '../utils/formatters';
import { formatShortINR } from '../utils/financialUtils';
import './KPICard.css';

const ICON_MAP = {
  Receipt,
  Wallet,
  Clock,
  Landmark,
  FileSpreadsheet,
  Hourglass,
  FileWarning,
  Building,
};

export function KPICard({ kpi, loading = false }) {
  if (loading || !kpi) {
    return (
      <div className="pm-card ui-kpi-card ui-kpi-card--skeleton" aria-hidden="true">
        <div className="ui-kpi-card__sk-line ui-kpi-card__sk-line--sm" />
        <div className="ui-kpi-card__sk-line ui-kpi-card__sk-line--lg" />
        <div className="ui-kpi-card__sk-line ui-kpi-card__sk-line--md" />
      </div>
    );
  }

  const Icon = ICON_MAP[kpi.icon] || Receipt;
  const numericValue = Number(kpi.value);
  const hasValidValue = kpi.value !== null && kpi.value !== undefined && Number.isFinite(numericValue);
  const formattedValue = !hasValidValue
    ? '—'
    : kpi.isCurrency
      ? formatShortINR(numericValue)
      : formatNumber(numericValue);

  const changeNum = kpi.changePct === null || kpi.changePct === undefined ? NaN : Number(kpi.changePct);
  const hasDelta = Number.isFinite(changeNum);
  const isPositive = hasDelta && changeNum >= 0;

  return (
    <Link to={kpi.to || '/dashboard'} className="pm-card ui-kpi-card">
      <div className="ui-kpi-card__top">
        <span className={`ui-kpi-card__icon ui-kpi-card__icon--${kpi.statusTone || 'info'}`}>
          <Icon size={18} />
        </span>
        {hasDelta ? (
          <span
            className={`ui-kpi-card__delta ${
              isPositive ? 'ui-kpi-card__delta--up' : 'ui-kpi-card__delta--down'
            }`}
          >
            {isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            <span className="tabular-nums">
              {isPositive ? `+${changeNum}%` : `${changeNum}%`}
            </span>
          </span>
        ) : (
          <span className={`ui-kpi-card__dot ui-kpi-card__dot--${kpi.statusTone || 'neutral'}`} />
        )}
      </div>

      <div className="ui-kpi-card__body">
        <span className="ui-kpi-card__title">{kpi.title || '—'}</span>
        <strong className="ui-kpi-card__value tabular-nums">{formattedValue}</strong>
        <span className="ui-kpi-card__desc">{kpi.description || ''}</span>
      </div>
    </Link>
  );
}

export default KPICard;
