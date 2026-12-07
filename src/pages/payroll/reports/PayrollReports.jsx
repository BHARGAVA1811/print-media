import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, SearchableDropdown } from '../../../components';
import { PayrollReportFilters } from '../../../components/payroll';
import { PAYROLL_REPORT_CATALOG, payrollReportService } from '../../../services/payrollReportService';
import { employeeService } from '../../../services/employeeService';
import { payrollService } from '../../../services/payrollService';
import { getMonthPeriodBounds, getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './PayrollReports.css';

export function PayrollReports() {
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [bounds] = useState(() => {
    const today = getPayrollTodayISO();
    return getMonthPeriodBounds(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  });
  const salaryEnabled = payrollService.getConfigSync().salaryModuleEnabled;

  const availableReports = PAYROLL_REPORT_CATALOG.filter(
    (item) => !item.salaryRequired || salaryEnabled
  );

  const [reportKey, setReportKey] = useState('employee_register');
  const [filters, setFilters] = useState({
    branchId: activeBranch || 'ALL',
    departmentId: '',
    fromDate: bounds.fromDate,
    toDate: bounds.toDate,
  });

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [report, setReport] = useState({ columns: [], rows: [] });

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    const today = new Date();
    Promise.all([
      employeeService.getMasters(companyId),
      payrollReportService.getPayrollReport({
        reportKey,
        companyId,
        branchId: filters.branchId,
        departmentId: filters.departmentId,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
        year: today.getFullYear(),
        month: today.getMonth() + 1,
      }),
    ])
      .then(([masterRes, reportRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setReport(reportRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Report failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, reportKey, filters, addToast]);

  const activeTitle =
    PAYROLL_REPORT_CATALOG.find((r) => r.key === reportKey)?.label || 'HR, Leave & Payroll Reports';

  const tableColumns = (report.columns || []).map((colLabel, idx) => ({
    key: `c${idx}`,
    header: colLabel,
    render: (_, row) => row.cells?.[idx] ?? '—',
  }));

  const tableData = (report.rows || []).map((cells, idx) => ({
    rowId: `row-${idx}`,
    cells,
  }));

  return (
    <div className="screen-pay-reports">
      <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Reports' }]} />

      <div className="screen-pay-reports__header">
        <div>
          <h1>{activeTitle}</h1>
          <p>
            Export workforce rosters, attendance summaries, leave &amp; optional holiday registers, and
            holiday schedules.
          </p>
        </div>
        <div className="screen-pay-reports__actions">
          <Button
            variant="outline"
            icon={Download}
            onClick={() => payrollReportService.exportCsv(reportKey, report.columns, report.rows)}
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            icon={Printer}
            onClick={() =>
              payrollReportService.downloadPdf(selectedCompany, activeTitle, report.columns, report.rows)
            }
          >
            Download PDF
          </Button>
        </div>
      </div>

      <div className="screen-pay-reports__select">
        <SearchableDropdown
          label="Select Report"
          clearable={false}
          options={availableReports.map((r) => ({ value: r.key, label: r.label }))}
          value={reportKey}
          onChange={(val) => setReportKey(val || 'employee_register')}
        />
      </div>

      <PayrollReportFilters
        branches={masters.branches}
        departments={masters.departments}
        filters={filters}
        onChange={setFilters}
        onReset={() =>
          setFilters({
            branchId: 'ALL',
            departmentId: '',
            fromDate: bounds.fromDate,
            toDate: bounds.toDate,
          })
        }
      />

      <DataTable columns={tableColumns} data={tableData} rowKey="rowId" />
    </div>
  );
}

export default PayrollReports;
