import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import './Breadcrumbs.css';

export function Breadcrumbs({ items = [] }) {
  return (
    <nav className="ui-breadcrumbs" aria-label="Breadcrumb">
      <ol className="ui-breadcrumbs__list">
        <li className="ui-breadcrumbs__item">
          <Link to="/dashboard" className="ui-breadcrumbs__link ui-breadcrumbs__home">
            <Home size={14} />
            <span>Home</span>
          </Link>
        </li>
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="ui-breadcrumbs__item">
              <ChevronRight size={14} className="ui-breadcrumbs__sep" />
              {isLast || !item.to ? (
                <span className="ui-breadcrumbs__current">{item.label}</span>
              ) : (
                <Link to={item.to} className="ui-breadcrumbs__link">
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumbs;
