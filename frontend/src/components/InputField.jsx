import { useId } from 'react';
import './InputField.css';

export function InputField({
  label,
  name,
  type = 'text',
  value,
  onChange,
  placeholder = '',
  required = false,
  disabled = false,
  readOnly = false,
  error = '',
  helperText = '',
  prefix = null,
  suffix = null,
  rightAction = null,
  icon: Icon = null,
  multiline = false,
  rows = 3,
  className = '',
  ...rest
}) {
  const inputId = useId();
  const wrapperClass = [
    'ui-field',
    error ? 'ui-field--error' : '',
    disabled ? 'ui-field--disabled' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapperClass}>
      {label && (
        <label className="ui-field__label" htmlFor={inputId}>
          <span>{label}</span>
          {required && <span className="ui-field__required" aria-hidden="true">*</span>}
        </label>
      )}
      <div className="ui-field__control">
        {Icon && (
          <span className="ui-field__icon">
            <Icon size={16} />
          </span>
        )}
        {prefix && <span className="ui-field__affix ui-field__affix--prefix">{prefix}</span>}
        {multiline ? (
          <textarea
            id={inputId}
            name={name}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            readOnly={readOnly}
            rows={rows}
            className="ui-field__input ui-field__textarea"
            {...rest}
          />
        ) : (
          <input
            id={inputId}
            name={name}
            type={type}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            readOnly={readOnly}
            className="ui-field__input"
            {...rest}
          />
        )}
        {rightAction && <div className="ui-field__right-action">{rightAction}</div>}
        {suffix && <span className="ui-field__affix ui-field__affix--suffix">{suffix}</span>}
      </div>
      {error && <p className="ui-field__error">{error}</p>}
      {!error && helperText && <p className="ui-field__helper">{helperText}</p>}
    </div>
  );
}

export default InputField;
