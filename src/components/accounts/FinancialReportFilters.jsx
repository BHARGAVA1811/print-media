import { RotateCcw, Search } from 'lucide-react';
import Button from '../Button';
import DatePicker from '../DatePicker';
import InputField from '../InputField';
import SearchableDropdown from '../SearchableDropdown';
import { getBranchOperationalKey } from '../../models/branchModel';
import './FinancialReportFilters.css';

export function FinancialReportFilters({
  branches = [],
  filters = {},
  onChange,
  onGenerate,
  onReset,
  onBack,
  extraFilters = null,
  showSearch = false,
}) {
  const branchOptions = [
    { value: 'ALL', label: 'All Branches' },
    ...branches.map((b) => ({
      value: b.id || b.legacyBranchKey ? getBranchOperationalKey(b) : (b.name || ''),
      label: b.status === 'Inactive' ? `${b.name} (${b.code}) [Inactive]` : b.code ? `${b.name} (${b.code})` : b.name,
    })),
  ];

  return (
    <div className="ui-acc-rep-filters">
      <div className="ui-acc-rep-filters__grid">
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={branchOptions}
          value={filters.branchId || 'ALL'}
          onChange={(val) => onChange?.({ ...filters, branchId: val || 'ALL' })}
        />
        <DatePicker
          label="From Date"
          required
          value={filters.fromDate || ''}
          onChange={(e) => onChange?.({ ...filters, fromDate: e.target.value })}
          helperText=""
        />
        <DatePicker
          label="To Date"
          required
          value={filters.toDate || ''}
          onChange={(e) => onChange?.({ ...filters, toDate: e.target.value })}
          helperText=""
        />
        {extraFilters}
        {showSearch && (
          <InputField
            label="Search Reference / Note"
            icon={Search}
            value={filters.search || ''}
            onChange={(e) => onChange?.({ ...filters, search: e.target.value })}
            placeholder="Ref, voucher, cheque..."
          />
        )}
      </div>
      <div className="ui-acc-rep-filters__actions">
        {onGenerate && (
          <Button variant="primary" onClick={onGenerate}>
            Generate
          </Button>
        )}
        {onReset && (
          <Button variant="outline" icon={RotateCcw} onClick={onReset}>
            Reset
          </Button>
        )}
        {onBack && (
          <Button variant="ghost" onClick={onBack}>
            Back
          </Button>
        )}
      </div>
    </div>
  );
}

export default FinancialReportFilters;
