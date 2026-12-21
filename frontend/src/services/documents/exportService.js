import { buildDocumentFileName } from '../../utils/documents/documentFileNameUtils';
import { downloadCsvFile } from '../../utils/documents/csvExportUtils';
import { downloadExcelFile } from '../../utils/documents/excelExportUtils';
import { documentSettingsService } from './documentSettingsService';

export const exportService = {
  async exportReportCSV({
    documentType = 'report',
    documentNumber = '',
    fromDate = '',
    toDate = '',
    headers = [],
    rows = [],
    numericColumns = [],
  }) {
    const perms = documentSettingsService.getDocumentPermissions();
    if (!perms.canExportReports) {
      throw new Error('You do not have permission to export reports.');
    }

    const fileName = buildDocumentFileName({
      documentType,
      documentNumber,
      fromDate,
      toDate,
      extension: 'csv',
    });

    downloadCsvFile(fileName, headers, rows, numericColumns);
    return { fileName, rowCount: rows.length };
  },

  async exportReportExcel({
    documentType = 'report',
    documentNumber = '',
    fromDate = '',
    toDate = '',
    sheetName = 'Report',
    title = '',
    subtitle = '',
    headers = [],
    rows = [],
    numericColumns = [],
    totalsRow = null,
  }) {
    const perms = documentSettingsService.getDocumentPermissions();
    if (!perms.canExportReports) {
      throw new Error('You do not have permission to export Excel workbooks.');
    }

    const fileName = buildDocumentFileName({
      documentType,
      documentNumber,
      fromDate,
      toDate,
      extension: 'xlsx',
    });

    downloadExcelFile(fileName, {
      sheetName,
      title,
      subtitle,
      headers,
      rows,
      numericColumns,
      totalsRow,
    });
    return { fileName, rowCount: rows.length };
  },
};
