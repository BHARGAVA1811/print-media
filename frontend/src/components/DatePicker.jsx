import { useId } from 'react';
import { Calendar } from 'lucide-react';
import './DatePicker.css';

export function DatePicker({
  label,
  name,
  value = '',
  onChange,
  required = false,
  disabled = false,
  min,
  max,
  error = '',
  helperText = 'Format: dd/mm/yyyy',
  className = '',
}) {
  const inputId = useId();

  return (
    <div className={`ui-date ${error ? 'ui-date--error' : ''} ${className}`}>
      {label && (
        <label className="ui-date__label" htmlFor={inputId}>
          <span>{label}</span>
          {required && <span className="ui-date__required">*</span>}
        </label>
      )}
      <div className="ui-date__control">
        <Calendar size={16} className="ui-date__icon" />
        <input
          id={inputId}
          name={name}
          type="date"
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          min={min}
          max={max}
          className="ui-date__input"
        />
      </div>
      {error && <p className="ui-date__error">{error}</p>}
      {!error && helperText && <p className="ui-date__helper">{helperText}</p>}
    </div>
  );
}

export default DatePicker;
