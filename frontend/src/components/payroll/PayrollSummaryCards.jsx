import { Users, UserCheck, UserMinus, Clock, CalendarClock, IndianRupee } from 'lucide-react';
import { formatCurrencyINR } from '../../utils/formatters';
import './PayrollSummaryCards.css';

const ICON_MAP = {
  users: Users,
  present: UserCheck,
  absent: UserMinus,
  pending: Clock,
  holiday: CalendarClock,
  currency: IndianRupee,
};

export function PayrollSummaryCards({ cards = [], columns = 4 }) {
  return (
    <div
      className="ui-pay-kpi-grid"
      style={{ '--pay-kpi-cols': columns }}
    >
      {cards.map((card) => {
        const Icon = card.icon && ICON_MAP[card.icon] ? ICON_MAP[card.icon] : Users;
        const displayValue =
          card.currency !== undefined
            ? formatCurrencyINR(card.currency)
            : card.value ?? '0';
        return (
          <div
            key={card.key || card.label}
            className={`ui-pay-kpi-card ui-pay-kpi-card--${card.tone || 'neutral'}`}
          >
            <div className="ui-pay-kpi-card__top">
              <span className="ui-pay-kpi-card__label">{card.label}</span>
              <span className="ui-pay-kpi-card__icon" aria-hidden="true">
                <Icon size={17} />
              </span>
            </div>
            <div className="ui-pay-kpi-card__value">{displayValue}</div>
            {card.subtext && (
              <div className="ui-pay-kpi-card__subtext">{card.subtext}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default PayrollSummaryCards;
