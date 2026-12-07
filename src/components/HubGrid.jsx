import { Link } from 'react-router-dom';
import { ArrowRight, FileSpreadsheet, List } from 'lucide-react';
import StatusBadge from './StatusBadge';
import './HubGrid.css';

export function HubGrid({ cards = [] }) {
  return (
    <div className="ui-hub-grid">
      {cards.map((card) => (
        <Link key={card.path} to={card.path} className="pm-card ui-hub-card">
          <div className="ui-hub-card__body">
            <div className="ui-hub-card__top">
              <span className="ui-hub-card__icon">
                <FileSpreadsheet size={18} />
              </span>
              <div className="ui-hub-card__badges">
                {card.hasList && (
                  <span className="ui-hub-card__list-tag">
                    <List size={12} />
                    LIST
                  </span>
                )}
                {card.docPages && (
                  <StatusBadge status={`p.${card.docPages}`} tone="neutral" />
                )}
              </div>
            </div>
            <h2 className="ui-hub-card__title">{card.title}</h2>
            <p className="ui-hub-card__desc">{card.description}</p>
          </div>
          <div className="ui-hub-card__footer">
            <span>Open Module</span>
            <ArrowRight size={14} />
          </div>
        </Link>
      ))}
    </div>
  );
}

export default HubGrid;
