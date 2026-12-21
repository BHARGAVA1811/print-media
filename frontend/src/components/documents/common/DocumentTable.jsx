import { cleanDocText, formatDocCurrency } from '../../../utils/documents/documentFormattingUtils';
import './DocumentTable.css';

export function DocumentTable({
  columns = [],
  rows = [],
  totalsRow = null,
  emptyMessage = 'No records available.',
}) {
  if (!columns.length) return null;

  return (
    <div className="ui-doc-table-wrap">
      <table className="ui-doc-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={col.align === 'right' || col.isCurrency ? 'ui-doc-num' : ''}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {!rows.length ? (
            <tr>
              <td colSpan={columns.length} className="ui-doc-table__empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, rIdx) => (
              <tr key={row.id || `doc-row-${rIdx}`}>
                {columns.map((col) => {
                  const val = row[col.key];
                  const isNumeric = col.align === 'right' || col.isCurrency;
                  return (
                    <td key={col.key} className={isNumeric ? 'ui-doc-num' : ''}>
                      {col.isCurrency
                        ? formatDocCurrency(val)
                        : cleanDocText(val, '—')}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
        {totalsRow && (
          <tfoot>
            <tr>
              {columns.map((col) => {
                const val = totalsRow[col.key];
                const isNumeric = col.align === 'right' || col.isCurrency;
                return (
                  <th key={col.key} className={isNumeric ? 'ui-doc-num' : ''}>
                    {col.isCurrency && val !== undefined && val !== ''
                      ? formatDocCurrency(val)
                      : cleanDocText(val, '')}
                  </th>
                );
              })}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export default DocumentTable;
