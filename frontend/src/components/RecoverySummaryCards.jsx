import { formatCurrencyINR, formatNumber } from '../utils/formatters';
import './RecoverySummaryCards.css';

export function RecoverySummaryCards({ cards = [], columns = 6 }) {
  return (
    <section
      className={`ui-rec-cards is-cols-${columns}`}
      aria-label="Recovery Summary Metrics"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const formatted = card.isCurrency
          ? formatCurrencyINR(card.value)
          : card.isRaw
            ? card.value
            : formatNumber(card.value);

        return (
          <article
            key={card.id}
            className={`ui-rec-card ${card.tone ? `is-${card.tone}` : ''}`}
          >
            <div className="ui-rec-card__head">
              <span className="ui-rec-card__label">{card.label}</span>
              {Icon ? (
                <span className="ui-rec-card__icon">
                  <Icon size={15} />
                </span>
              ) : null}
            </div>
            <strong className="ui-rec-card__value tabular-nums">{formatted}</strong>
            {card.caption ? (
              <span className="ui-rec-card__caption">{card.caption}</span>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}

export default RecoverySummaryCards;
