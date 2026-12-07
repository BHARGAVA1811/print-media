import { AttendanceStatusBadge } from './AttendanceStatusBadge';
import './AttendanceMatrix.css';

export function AttendanceMatrix({
  days = [],
  rows = [],
  onCellClick = null,
}) {
  if (!rows.length) {
    return (
      <div className="ui-att-matrix-empty">
        No active employees match the selected filters for this period.
      </div>
    );
  }

  return (
    <div className="ui-att-matrix-wrap">
      <table className="ui-att-matrix">
        <thead>
          <tr>
            <th className="ui-att-matrix__sticky-col">Employee</th>
            {days.map((d) => (
              <th key={d.iso} className="ui-att-matrix__day-col" title={`${d.iso} (${d.weekdayShort})`}>
                {String(d.day).padStart(2, '0')}
              </th>
            ))}
            <th className="ui-att-matrix__summary-col">P</th>
            <th className="ui-att-matrix__summary-col">A</th>
            <th className="ui-att-matrix__summary-col">L</th>
            <th className="ui-att-matrix__summary-col">NM</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.employeeId}>
              <td className="ui-att-matrix__sticky-col">
                <div className="ui-att-matrix__emp-name">{row.employeeName}</div>
                <div className="ui-att-matrix__emp-meta">
                  {row.employeeCode} • {row.departmentName}
                </div>
              </td>
              {(row.cells || []).map((cell) => (
                <td key={cell.dateISO} className="ui-att-matrix__cell">
                  {cell.effectiveStatus !== 'Not Applicable' ? (
                    <button
                      type="button"
                      className="ui-att-matrix__cell-btn"
                      onClick={() => onCellClick?.(row, cell)}
                      title={`${row.employeeName} • ${cell.dateISO}: ${cell.effectiveStatus}`}
                    >
                      <AttendanceStatusBadge
                        status={cell.effectiveStatus}
                        compact
                        conflict={cell.hasLeaveConflict}
                      />
                    </button>
                  ) : (
                    <span className="ui-att-matrix__ineligible" title={cell.lockedReason || 'Outside tenure'}>
                      —
                    </span>
                  )}
                </td>
              ))}
              <td className="ui-att-matrix__summary-col">{row.summary?.presentDays ?? 0}</td>
              <td className="ui-att-matrix__summary-col">{row.summary?.absentDays ?? 0}</td>
              <td className="ui-att-matrix__summary-col">{row.summary?.leaveDays ?? 0}</td>
              <td className="ui-att-matrix__summary-col">{row.summary?.unmarkedDays ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default AttendanceMatrix;
