import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';
import './SearchableDropdown.css';

export function SearchableDropdown({
  label,
  options = [],
  value = '',
  onChange,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No matching options',
  required = false,
  disabled = false,
  clearable = true,
  error = '',
  helperText = '',
  onAddNew = null,
  addNewLabel = 'Add New',
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const triggerId = useId();

  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const selectedOption = normalizedOptions.find((opt) => opt.value === value);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        String(opt.value).toLowerCase().includes(q)
    );
  }, [normalizedOptions, query]);

  const handleSelect = (optValue) => {
    onChange?.(optValue);
    setIsOpen(false);
    setQuery('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('');
    setQuery('');
  };

  return (
    <div
      ref={containerRef}
      className={`ui-select ${error ? 'ui-select--error' : ''} ${className}`}
    >
      {(label || onAddNew) && (
        <div className="ui-select__label-row">
          {label ? (
            <label className="ui-select__label" htmlFor={triggerId}>
              <span>{label}</span>
              {required && <span className="ui-select__required">*</span>}
            </label>
          ) : (
            <span />
          )}
          {onAddNew && !disabled && (
            <button
              type="button"
              className="ui-select__add-new"
              onClick={onAddNew}
            >
              <Plus size={12} />
              <span>{addNewLabel}</span>
            </button>
          )}
        </div>
      )}
      <button
        id={triggerId}
        type="button"
        disabled={disabled}
        className={`ui-select__trigger ${isOpen ? 'ui-select__trigger--open' : ''}`}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        <span
          className={`ui-select__value ${
            !selectedOption ? 'ui-select__value--placeholder' : ''
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="ui-select__actions">
          {clearable && value && !disabled && (
            <span
              role="button"
              tabIndex={0}
              className="ui-select__clear"
              onClick={handleClear}
              onKeyDown={(e) => e.key === 'Enter' && handleClear(e)}
              aria-label="Clear selection"
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown size={16} className="ui-select__chevron" />
        </span>
      </button>

      {isOpen && (
        <div className="ui-select__menu">
          <div className="ui-select__search">
            <Search size={14} className="ui-select__search-icon" />
            <input
              type="text"
              className="ui-select__search-input"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <ul className="ui-select__list" role="listbox">
            {filteredOptions.length === 0 ? (
              <li className="ui-select__empty">{emptyMessage}</li>
            ) : (
              filteredOptions.map((opt) => (
                <li key={opt.value}>
                  <button
                    type="button"
                    className={`ui-select__option ${
                      opt.value === value ? 'ui-select__option--selected' : ''
                    }`}
                    onClick={() => handleSelect(opt.value)}
                  >
                    <span>{opt.label}</span>
                    {opt.meta && (
                      <span className="ui-select__option-meta">{opt.meta}</span>
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}

      {error && <p className="ui-select__error">{error}</p>}
      {!error && helperText && <p className="ui-select__helper">{helperText}</p>}
    </div>
  );
}

export default SearchableDropdown;
