import { ArrowDownLeft, ArrowUpRight, Banknote, BookCheck, Landmark, Receipt, Wallet } from 'lucide-react';
import { formatCurrencyINR } from '../../utils/formatters';
import './AccountsSummaryCards.css';

const ICON_MAP = {
  cash: Banknote,
  bank: Landmark,
  receivable: ArrowDownLeft,
  payable: ArrowUpRight,
  receipts: Receipt,
  payments: Wallet,
  posted: BookCheck,
};

export function AccountsSummaryCards({ cards = [], columns = 4 }) {
  return (
    <div className="ui-acc-kpi-grid" style={{ '--acc-kpi-cols': columns }}>
      {cards.map((card) => {
        const Icon = card.icon && ICON_MAP[card.icon] ? ICON_MAP[card.icon] : Wallet;
        const displayValue =
          card.currency !== undefined ? formatCurrencyINR(card.currency) : card.value ?? '0';
        return (
          <div
            key={card.key || card.label}
            className={`ui-acc-kpi-card ui-acc-kpi-card--${card.tone || 'neutral'}`}
          >
            <div className="ui-acc-kpi-card__top">
              <span className="ui-acc-kpi-card__label">{card.label}</span>
              <span className="ui-acc-kpi-card__icon" aria-hidden="true">
                <Icon size={17} />
              </span>
            </div>
            <div className="ui-acc-kpi-card__value">{displayValue}</div>
            {card.subtext && <div className="ui-acc-kpi-card__subtext">{card.subtext}</div>}
          </div>
        );
      })}
    </div>
  );
}

export default AccountsSummaryCards;
