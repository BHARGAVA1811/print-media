import { Plus, Trash2 } from 'lucide-react';
import Button from '../Button';
import InputField from '../InputField';
import SearchableDropdown from '../SearchableDropdown';
import { formatCurrencyINR } from '../../utils/formatters';
import { computeVoucherGrandTotal } from '../../utils/accountingCalculationUtils';
import './VoucherTransactionTable.css';

export function VoucherTransactionTable({
  rows = [],
  accountOptions = [],
  rowErrors = {},
  disabled = false,
  showChequeColumns = false,
  onChangeRows,
  onOpenAllocation = null,
  allocationLabel = 'Link Doc',
}) {
  const grandTotal = computeVoucherGrandTotal(rows);

  const updateRow = (idx, key, value) => {
    const next = rows.map((row, i) => (i === idx ? { ...row, [key]: value } : row));
    onChangeRows?.(next);
  };

  const addRow = () => {
    onChangeRows?.([
      ...rows,
      {
        accountId: '',
        particulars: '',
        amount: '',
        chequeNumber: '',
        chequeDate: '',
        chequeBank: '',
        chequePlace: '',
      },
    ]);
  };

  const removeRow = (idx) => {
    if (rows.length <= 1) return;
    onChangeRows?.(rows.filter((_, i) => i !== idx));
  };

  return (
    <div className="ui-acc-vrows">
      <div className="ui-acc-vrows__table-wrap">
        <table className="ui-acc-vrows__table">
          <thead>
            <tr>
              <th style={{ width: 52 }}>S.No</th>
              <th style={{ minWidth: 230 }}>Account *</th>
              <th style={{ minWidth: 220 }}>Particulars / Narration</th>
              <th style={{ width: 150, textAlign: 'right' }}>Amount (Rs.) *</th>
              {showChequeColumns && <th style={{ minWidth: 180 }}>Cheque Details</th>}
              {onOpenAllocation && <th style={{ width: 120 }}>Related Doc</th>}
              {!disabled && <th style={{ width: 88 }}>Action</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const err = rowErrors[idx] || {};
              return (
                <tr key={idx}>
                  <td className="ui-acc-vrows__sno">{idx + 1}</td>
                  <td>
                    <SearchableDropdown
                      clearable={false}
                      disabled={disabled}
                      options={accountOptions}
                      value={row.accountId || ''}
                      onChange={(val) => updateRow(idx, 'accountId', val || '')}
                      error={err.accountId}
                      placeholder="Select account..."
                    />
                  </td>
                  <td>
                    <InputField
                      disabled={disabled}
                      value={row.particulars || ''}
                      onChange={(e) => updateRow(idx, 'particulars', e.target.value)}
                      placeholder="Account particulars / bill note..."
                    />
                  </td>
                  <td>
                    <InputField
                      disabled={disabled}
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.amount ?? ''}
                      onChange={(e) => updateRow(idx, 'amount', e.target.value)}
                      error={err.amount}
                      placeholder="0.00"
                    />
                  </td>
                  {showChequeColumns && (
                    <td>
                      <div className="ui-acc-vrows__cheque">
                        <InputField
                          disabled={disabled}
                          value={row.chequeNumber || ''}
                          onChange={(e) => updateRow(idx, 'chequeNumber', e.target.value)}
                          error={err.chequeNumber}
                          placeholder="Cheque #"
                        />
                        <InputField
                          disabled={disabled}
                          value={row.chequeBank || ''}
                          onChange={(e) => updateRow(idx, 'chequeBank', e.target.value)}
                          placeholder="Bank & Place"
                        />
                      </div>
                    </td>
                  )}
                  {onOpenAllocation && (
                    <td>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={disabled || !row.accountId}
                        onClick={() => onOpenAllocation(row, idx)}
                      >
                        {allocationLabel}
                      </Button>
                    </td>
                  )}
                  {!disabled && (
                    <td>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Trash2}
                        disabled={rows.length <= 1}
                        onClick={() => removeRow(idx)}
                        title="Remove row"
                      >
                        Remove
                      </Button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="ui-acc-vrows__footer">
        {!disabled ? (
          <Button size="sm" variant="outline" icon={Plus} onClick={addRow}>
            Add Transaction Row
          </Button>
        ) : (
          <span />
        )}
        <div className="ui-acc-vrows__total">
          <span>Grand Total</span>
          <strong>{formatCurrencyINR(grandTotal)}</strong>
        </div>
      </div>
    </div>
  );
}

export default VoucherTransactionTable;
