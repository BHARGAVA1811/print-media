import './Card.css';

export function Card({
  title = '',
  subtitle = '',
  headerActions = null,
  footer = null,
  padding = 'md',
  className = '',
  children,
}) {
  return (
    <div className={`ui-card ${className}`}>
      {(title || subtitle || headerActions) && (
        <div className="ui-card__header">
          <div>
            {title && <h2 className="ui-card__title">{title}</h2>}
            {subtitle && <p className="ui-card__subtitle">{subtitle}</p>}
          </div>
          {headerActions && <div className="ui-card__actions">{headerActions}</div>}
        </div>
      )}
      <div className={`ui-card__body ui-card__body--${padding}`}>{children}</div>
      {footer && <div className="ui-card__footer">{footer}</div>}
    </div>
  );
}

export default Card;
