import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatCurrencyINR } from '../../utils/formatters';
import './AccountingEntryPreview.css';

export function AccountingEntryPreview({ preview }) {
  if (!preview) return null;

  if (!preview.valid) {
    return (
      <div className="ui-acc-je-preview ui-acc-je-preview--warn">
        <AlertTriangle size={16} />
        <span>{preview.error || 'Complete Primary Account and at least one transaction row to preview double-entry ledger impact.'}</span>
      </div>
    );
  }

  const lines = preview.lines || [];
  const totalDr = lines.reduce((s, l) => s + Number(l.debitAmount || 0), 0);
  const totalCr = lines.reduce((s, l) => s + Number(l.creditAmount || 0), 0);

  return (
    <div className="ui-acc-je-preview">
      <div className="ui-acc-je-preview__head">
        <strong>Double-Entry Posting Preview (Balanced)</strong>
        <span className="ui-acc-je-preview__ok">
          <CheckCircle2 size={14} /> Debits = Credits ({formatCurrencyINR(totalDr)})
        </span>
      </div>
      <div className="ui-acc-je-preview__table-wrap">
        <table className="ui-acc-je-preview__table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Narration</th>
              <th style={{ textAlign: 'right' }}>Debit (Dr)</th>
              <th style={{ textAlign: 'right' }}>Credit (Cr)</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, i) => (
              <tr key={line.id || i}>
                <td><strong>{line.accountName}</strong></td>
                <td>{line.narration || '—'}</td>
                <td className="ui-acc-je-preview__amt">
                  {line.debitAmount > 0 ? formatCurrencyINR(line.debitAmount) : '—'}
                </td>
                <td className="ui-acc-je-preview__amt">
                  {line.creditAmount > 0 ? formatCurrencyINR(line.creditAmount) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={2}>Total</th>
              <th className="ui-acc-je-preview__amt">{formatCurrencyINR(totalDr)}</th>
              <th className="ui-acc-je-preview__amt">{formatCurrencyINR(totalCr)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default AccountingEntryPreview;
