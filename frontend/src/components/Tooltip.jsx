import './Tooltip.css';

export function Tooltip({ content = '', placement = 'right', disabled = false, children }) {
  if (!content || disabled) {
    return children;
  }

  return (
    <span className={`ui-tooltip ui-tooltip--${placement}`}>
      {children}
      <span className="ui-tooltip__bubble" role="tooltip">
        {content}
      </span>
    </span>
  );
}

export default Tooltip;
