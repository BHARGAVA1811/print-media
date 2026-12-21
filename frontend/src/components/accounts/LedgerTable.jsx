import { ExternalLink } from 'lucide-react';
import Button from '../Button';
import { formatCurrencyINR } from '../../utils/formatters';
import { formatDateDDMMYYYY } from '../../utils/dateUtils';
import './LedgerTable.css';

export function LedgerTable({
  section,
  onDrillDown = null,
}) {
  if (!section) return null;

  return (
    <div className="ui-acc-ledger-sec">
      <div className="ui-acc-ledger-sec__head">
        <div>
          <h3>{section.accountName}</h3>
          <span>
            {section.accountCode} • {section.accountGroupName}
          </span>
        </div>
        <div className="ui-acc-ledger-sec__badges">
          <div>
            <span>Opening</span>
            <strong>{formatCurrencyINR(section.openingBalance)} {section.openingDrCr}</strong>
          </div>
          <div>
            <span>Total Debit</span>
            <strong>{formatCurrencyINR(section.totalDebit)}</strong>
          </div>
          <div>
            <span>Total Credit</span>
            <strong>{formatCurrencyINR(section.totalCredit)}</strong>
          </div>
          <div>
            <span>Closing Balance</span>
            <strong>{formatCurrencyINR(section.closingBalance)} {section.closingDrCr}</strong>
          </div>
        </div>
      </div>

      <div className="ui-acc-ledger-sec__wrap">
        <table className="ui-acc-ledger-sec__table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Voucher #</th>
              <th>Type</th>
              <th>Particulars</th>
              <th>Reference</th>
              <th style={{ textAlign: 'right' }}>Debit (Dr)</th>
              <th style={{ textAlign: 'right' }}>Credit (Cr)</th>
              <th style={{ textAlign: 'right' }}>Balance</th>
              <th>Dr/Cr</th>
              {onDrillDown && <th>Doc</th>}
            </tr>
          </thead>
          <tbody>
            {(section.rows || []).length === 0 ? (
              <tr>
                <td colSpan={onDrillDown ? 10 : 9} className="ui-acc-ledger-sec__empty">
                  No posted ledger transactions in selected date range.
                </td>
              </tr>
            ) : (
              section.rows.map((r) => (
                <tr key={r.id}>
                  <td>{formatDateDDMMYYYY(r.postingDate)}</td>
                  <td className="ui-acc-ledger-sec__mono">{r.voucherNumber}</td>
                  <td>{r.voucherType}</td>
                  <td>{r.particulars}</td>
                  <td>{r.reference}</td>
                  <td className="ui-acc-ledger-sec__amt">
                    {r.debitAmount > 0 ? formatCurrencyINR(r.debitAmount) : '—'}
                  </td>
                  <td className="ui-acc-ledger-sec__amt">
                    {r.creditAmount > 0 ? formatCurrencyINR(r.creditAmount) : '—'}
                  </td>
                  <td className="ui-acc-ledger-sec__amt">
                    <strong>{formatCurrencyINR(r.runningBalance)}</strong>
                  </td>
                  <td>{r.runningDrCr}</td>
                  {onDrillDown && (
                    <td>
                      {r.voucherId && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={ExternalLink}
                          onClick={() => onDrillDown(r)}
                        >
                          Open
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default LedgerTable;
