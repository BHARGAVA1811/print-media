import './Button.css';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  icon: Icon = null,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  onClick,
  ...rest
}) {
  const classes = [
    'ui-btn',
    `ui-btn--${variant}`,
    `ui-btn--${size}`,
    fullWidth ? 'ui-btn--full' : '',
    loading ? 'ui-btn--loading' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      onClick={onClick}
      {...rest}
    >
      {loading && <span className="ui-btn__spinner" aria-hidden="true" />}
      {!loading && Icon && iconPosition === 'left' && (
        <Icon className="ui-btn__icon" size={size === 'sm' ? 14 : 16} />
      )}
      {children && <span className="ui-btn__label">{children}</span>}
      {!loading && Icon && iconPosition === 'right' && (
        <Icon className="ui-btn__icon" size={size === 'sm' ? 14 : 16} />
      )}
    </button>
  );
}
export default Button;
