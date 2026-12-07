import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpenCheck,
  Bookmark,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import './FavoriteCard.css';

const MODULE_ICONS = {
  Dashboard: LayoutDashboard,
  Billing: Receipt,
  Payroll: Users,
  Accounts: BookOpenCheck,
  Administration: ShieldCheck,
};

export function FavoriteCard({
  item,
  index,
  totalCount,
  disableReorder = false,
  onMoveUp,
  onMoveDown,
  onRemove,
}) {
  const Icon = MODULE_ICONS[item.module] || Bookmark;

  return (
    <article className="pm-card ui-fav-card">
      <div className="ui-fav-card__body">
        <div className="ui-fav-card__top">
          <div className="ui-fav-card__mod-row">
            <span className="ui-fav-card__icon">
              <Icon size={17} />
            </span>
            <StatusBadge status={item.module || 'Module'} tone="info" />
          </div>

          <div className="ui-fav-card__controls">
            <button
              type="button"
              className="ui-fav-card__ctrl-btn"
              disabled={disableReorder || index === 0}
              onClick={() => onMoveUp?.(index)}
              aria-label={`Move ${item.title} up`}
              title="Move up"
            >
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              className="ui-fav-card__ctrl-btn"
              disabled={disableReorder || index === totalCount - 1}
              onClick={() => onMoveDown?.(index)}
              aria-label={`Move ${item.title} down`}
              title="Move down"
            >
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              className="ui-fav-card__ctrl-btn ui-fav-card__ctrl-btn--danger"
              onClick={() => onRemove?.(item)}
              aria-label={`Remove ${item.title} from favorites`}
              title="Remove Favorite"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <h2 className="ui-fav-card__title">{item.title}</h2>
        <p className="ui-fav-card__desc">
          {item.description || `Quick shortcut to ${item.title} in ${item.module}.`}
        </p>
        <span className="ui-fav-card__path">{item.path}</span>
      </div>

      <div className="ui-fav-card__footer">
        <Link to={item.path} className="ui-fav-card__open">
          <span>Open Screen</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}

export default FavoriteCard;
