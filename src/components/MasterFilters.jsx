import { RotateCcw, Search } from 'lucide-react';
import Button from './Button';
import InputField from './InputField';
import './MasterFilters.css';

export function MasterFilters({
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'Search records...',
  statusFilter = 'all',
  onStatusChange,
  onReset,
  children = null,
}) {
  return (
    <section className="pm-card ui-master-filters" aria-label="Filters">
      <div className="ui-master-filters__row">
        <div className="ui-master-filters__search">
          <InputField
            icon={Search}
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        </div>

        <div className="ui-master-filters__controls">
          {children}

          {onStatusChange && (
            <label className="ui-master-filters__select-wrap">
              <span className="ui-master-filters__label">Status</span>
              <select
                className="ui-master-filters__select"
                value={statusFilter}
                onChange={(e) => onStatusChange(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
          )}

          {onReset && (
            <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onReset}>
              Reset
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

export default MasterFilters;
