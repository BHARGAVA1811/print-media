import apiClient from './apiClient';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import { dataProvider } from '../providers/dataProvider';
import { reportAdapter } from '../adapters/reportAdapter';
import { roReportService } from './roReportService';
import { clientBillReportService } from './clientBillReportService';
import { supplierBillReportService } from './supplierBillReportService';
import { ageingReportService } from './ageingReportService';
import { payrollReportService } from './payrollReportService';
import { financialReportService } from './financialReportService';

/**
 * Unified Operational & Financial Report Dispatcher (Phase 13).
 * Maps standard report keys across mock domain services and ASP.NET Core /reports endpoints.
 */
const MOCK_REPORT_RUNNERS = {
  print_ro_diary: (filters) => roReportService.generatePrintDiaryReport(filters),
  electronic_ro_diary: (filters) => roReportService.generateElectronicDiaryReport(filters),
  electronic_ro_register: (filters) => roReportService.generateElectronicRORegister(filters),
  bills_for_client: (filters) => clientBillReportService.getBillsForClientReport(filters),
  pending_print_bills: (filters) => clientBillReportService.getPendingPrintBillsReport(filters),
  pending_electronic_bills: (filters) => clientBillReportService.getPendingElectronicBillsReport(filters),
  pending_publisher_bills: (filters) => supplierBillReportService.getPublisherBillsPending(filters),
  ageing_report: (filters) => ageingReportService.getAgeingReport(filters),
  payroll_report: (filters) => payrollReportService.getPayrollReport(filters),
  day_book: (filters) => financialReportService.getDayBook(filters),
  trial_balance: (filters) => financialReportService.getTrialBalance(filters),
  profit_and_loss: (filters) => financialReportService.getProfitAndLoss(filters),
  balance_sheet: (filters) => financialReportService.getBalanceSheet(filters),
  bank_reconciliation: (filters) => financialReportService.getBankReconciliation(filters),
};

export const reportService = {
  getSupportedReportTypes() {
    return Object.keys(MOCK_REPORT_RUNNERS);
  },

  async runReport(reportType, filters = {}) {
    const runner = MOCK_REPORT_RUNNERS[reportType];
    return dataProvider.dispatch({
      mockHandler: async () => {
        if (!runner) {
          throw new Error(`Unsupported report type "${reportType}".`);
        }
        return runner(filters);
      },
      httpHandler: async () => {
        const dto = await apiClient.get(`${API_ENDPOINTS.reports.base}/${reportType}`, {
          params: reportAdapter.toReportQuery({ reportType, ...filters }),
        });
        return reportAdapter.fromReportResponse(dto);
      },
    });
  },
};
