import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home, Star } from 'lucide-react';
import { findScreenByPath } from '../mock/navigationData';
import { useApp } from '../hooks/useApp';
import { useToast } from '../hooks/useToast';
import './Breadcrumb.css';

export function Breadcrumb({ items = null }) {
  const location = useLocation();
  const matched = findScreenByPath(location.pathname);
  const { isFavorite, toggleFavorite } = useApp();
  const { addToast } = useToast();

  const trail = items || matched?.breadcrumbs || [{ label: 'Dashboard', to: '/dashboard' }];
  const canFavorite = Boolean(matched && matched.path !== '/favorites');
  const favored = canFavorite ? isFavorite(matched.path) : false;

  const handleToggleFavorite = async () => {
    if (!matched) return;
    const added = await toggleFavorite({
      path: matched.path,
      title: matched.label,
      module: matched.module,
      description: `Quick shortcut to ${matched.label} (${matched.module}).`,
    });
    addToast({
      type: added ? 'success' : 'info',
      title: added ? 'Added to Favorites' : 'Removed from Favorites',
      message: matched.label,
    });
  };

  return (
    <div className="layout-breadcrumb-row">
      <nav className="layout-breadcrumb" aria-label="Breadcrumb">
        <ol className="layout-breadcrumb__list">
          <li className="layout-breadcrumb__item">
            <Link to="/dashboard" className="layout-breadcrumb__link">
              <Home size={14} />
              <span>Home</span>
            </Link>
          </li>
          {trail.map((item, idx) => {
            const isLast = idx === trail.length - 1;
            return (
              <li key={`${item.label}-${idx}`} className="layout-breadcrumb__item">
                <ChevronRight size={14} className="layout-breadcrumb__sep" />
                {isLast || !item.to ? (
                  <span className="layout-breadcrumb__current">{item.label}</span>
                ) : (
                  <Link to={item.to} className="layout-breadcrumb__link">
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {canFavorite && (
        <button
          type="button"
          className={`layout-breadcrumb__fav-btn ${
            favored ? 'layout-breadcrumb__fav-btn--active' : ''
          }`}
          onClick={handleToggleFavorite}
          aria-pressed={favored}
          aria-label={
            favored
              ? `Remove ${matched.label} from favorites`
              : `Add ${matched.label} to favorites`
          }
          title={favored ? 'Remove from Favorites' : 'Add to Favorites'}
        >
          <Star size={14} fill={favored ? 'currentColor' : 'none'} />
          <span>{favored ? 'Favorited' : 'Favorite'}</span>
        </button>
      )}
    </div>
  );
}

export default Breadcrumb;
