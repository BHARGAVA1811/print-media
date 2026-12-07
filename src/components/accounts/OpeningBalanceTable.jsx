import { formatCurrencyINR } from '../../utils/formatters';
import { fromPaise, toPaise } from '../../utils/clientBillCalculationUtils';
import InputField from '../InputField';
import Button from '../Button';
import './OpeningBalanceTable.css';

export function OpeningBalanceTable({
  branches = [],
  rows = [],
  disabled = false,
  onChangeRows,
}) {
  const rowMap = Object.fromEntries((rows || []).map((r) => [r.branchId, r]));

  const displayRows = branches.map((b) => {
    const rec = rowMap[b.name] || {
      branchId: b.name,
      accessible: true,
      openingBalance: '',
      drCr: 'Dr',
      effectiveDate: '2026-04-01',
    };
    return { ...rec, branchName: b.name };
  });

  const { drTotalP, crTotalP } = displayRows.reduce(
    (acc, rec) => {
      const p = Math.max(0, toPaise(rec.openingBalance || 0));
      if (rec.accessible !== false && p > 0) {
        if (rec.drCr === 'Cr') acc.crTotalP += p;
        else acc.drTotalP += p;
      }
      return acc;
    },
    { drTotalP: 0, crTotalP: 0 }
  );

  const handlePatch = (branchName, patch) => {
    const next = branches.map((b) => {
      const existing = rowMap[b.name] || {
        branchId: b.name,
        accessible: true,
        openingBalance: 0,
        drCr: 'Dr',
        effectiveDate: '2026-04-01',
      };
      return b.name === branchName ? { ...existing, ...patch } : existing;
    });
    onChangeRows?.(next);
  };

  const handleSelectAllBranches = () => {
    const next = branches.map((b) => ({
      ...(rowMap[b.name] || {
        branchId: b.name,
        openingBalance: 0,
        drCr: 'Dr',
        effectiveDate: '2026-04-01',
      }),
      accessible: true,
    }));
    onChangeRows?.(next);
  };

  return (
    <div className="ui-acc-ob">
      {!disabled && (
        <div className="ui-acc-ob__toolbar">
          <Button size="sm" variant="outline" onClick={handleSelectAllBranches}>
            Select All Branches
          </Button>
          <div className="ui-acc-ob__totals">
            <span>Debit Total: <strong>{formatCurrencyINR(fromPaise(drTotalP))}</strong></span>
            <span>Credit Total: <strong>{formatCurrencyINR(fromPaise(crTotalP))}</strong></span>
            <span>Difference: <strong>{formatCurrencyINR(fromPaise(Math.abs(drTotalP - crTotalP)))}</strong></span>
          </div>
        </div>
      )}

      <div className="ui-acc-ob__wrap">
        <table className="ui-acc-ob__table">
          <thead>
            <tr>
              <th>Branch</th>
              <th style={{ width: 95 }}>Access</th>
              <th style={{ width: 170 }}>Opening Balance</th>
              <th style={{ width: 100 }}>Dr / Cr</th>
              <th style={{ width: 165 }}>Effective Date</th>
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row) => (
              <tr key={row.branchName}>
                <td><strong>{row.branchName}</strong></td>
                <td>
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={row.accessible !== false}
                    onChange={(e) => handlePatch(row.branchName, { accessible: e.target.checked })}
                  />
                </td>
                <td>
                  <InputField
                    disabled={disabled || row.accessible === false}
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.openingBalance ?? ''}
                    onChange={(e) => handlePatch(row.branchName, { openingBalance: e.target.value })}
                    placeholder="0.00"
                  />
                </td>
                <td>
                  <select
                    className="ui-acc-ob__select"
                    disabled={disabled || row.accessible === false}
                    value={row.drCr || 'Dr'}
                    onChange={(e) => handlePatch(row.branchName, { drCr: e.target.value })}
                  >
                    <option value="Dr">Dr</option>
                    <option value="Cr">Cr</option>
                  </select>
                </td>
                <td>
                  <InputField
                    disabled={disabled}
                    type="date"
                    value={row.effectiveDate || '2026-04-01'}
                    onChange={(e) => handlePatch(row.branchName, { effectiveDate: e.target.value })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default OpeningBalanceTable;
