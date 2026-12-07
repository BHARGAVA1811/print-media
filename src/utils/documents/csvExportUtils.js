/**
 * Safe CSV Serialization & Download Utility (Phase 12).
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) on text cells
 * without breaking signed numeric cells, preserves leading zeros, and exports all filtered rows.
 */

export function sanitizeCsvCell(value, { isNumeric = false } = {}) {
  if (value === null || value === undefined) return '';
  if (isNumeric && typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  const str = String(value);
  if (str.length > 0 && /^[=+\-@\t\r]/.test(str)) {
    // Allow valid signed decimal numbers passed as numeric string if explicitly requested, else guard
    if (isNumeric && /^-?\d+(\.\d+)?$/.test(str)) return str;
    return `'${str}`;
  }
  return str;
}

export function buildCsvContent(headers = [], rows = [], numericColumns = new Set()) {
  const headerLine = headers
    .map((h) => `"${sanitizeCsvCell(h).replace(/"/g, '""')}"`)
    .join(',');

  const bodyLines = (rows || []).map((row) =>
    row
      .map((cell, colIdx) => {
        const isNum = numericColumns.has(colIdx) || typeof cell === 'number';
        const clean = sanitizeCsvCell(cell, { isNumeric: isNum });
        return `"${clean.replace(/"/g, '""')}"`;
      })
      .join(',')
  );

  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
}

export function downloadCsvFile(filename, headers = [], rows = [], numericColumns = []) {
  const numSet = numericColumns instanceof Set ? numericColumns : new Set(numericColumns);
  const content = buildCsvContent(headers, rows, numSet);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
