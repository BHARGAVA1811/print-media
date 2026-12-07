import { cleanDocText, formatDocCurrency } from '../../../utils/documents/documentFormattingUtils';
import './DocumentTotals.css';

export function DocumentTotals({ items = [] }) {
  if (!items.length) return null;

  return (
    <div className="ui-doc-totals ui-doc-keep-together">
      {items.map((row, idx) => (
        <div
          key={`${row.label}-${idx}`}
          className={`ui-doc-totals__row ${row.highlight ? 'ui-doc-totals__grand' : ''} ${
            row.isDiscount ? 'ui-doc-totals__discount' : ''
          } ${row.isBalance ? 'ui-doc-totals__balance' : ''}`}
        >
          <span>{row.label}</span>
          <strong className="ui-doc-num">
            {row.rawDisplay ? cleanDocText(row.rawDisplay) : formatDocCurrency(row.value)}
          </strong>
        </div>
      ))}
    </div>
  );
}

export default DocumentTotals;
