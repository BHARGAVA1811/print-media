import { useId } from 'react';
import './Checkbox.css';

export function Checkbox({
  label,
  checked = false,
  onChange,
  disabled = false,
  helperText = '',
  className = '',
  ...rest
}) {
  const checkboxId = useId();

  return (
    <label
      htmlFor={checkboxId}
      className={`ui-checkbox ${disabled ? 'ui-checkbox--disabled' : ''} ${className}`}
    >
      <input
        id={checkboxId}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="ui-checkbox__input"
        {...rest}
      />
      <span className="ui-checkbox__box" aria-hidden="true" />
      {(label || helperText) && (
        <span className="ui-checkbox__text">
          {label && <span className="ui-checkbox__label">{label}</span>}
          {helperText && <span className="ui-checkbox__helper">{helperText}</span>}
        </span>
      )}
    </label>
  );
}

export default Checkbox;
