import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Breadcrumbs, Button, DataTable, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { PayrollReportFilters } from '../../../components/payroll';
import {
  ATTENDANCE_REPORT_TYPES,
  attendanceReportService,
} from '../../../services/attendanceReportService';
import { employeeService } from '../../../services/employeeService';
import { ATTENDANCE_STATUSES } from '../../../utils/attendanceCalculationUtils';
import { getMonthPeriodBounds, getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './AttendanceReport.css';

export function AttendanceReport() {
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [defaultRange] = useState(() => {
    const today = getPayrollTodayISO();
    return getMonthPeriodBounds(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  });

  const [reportType, setReportType] = useState('monthly');
  const [filters, setFilters] = useState({
    branchId: activeBranch || 'ALL',
    departmentId: '',
    employeeId: '',
    status: 'all',
    fromDate: defaultRange.fromDate,
    toDate: defaultRange.toDate,
  });

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [employees, setEmployees] = useState([]);
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({ companyId }),
      attendanceReportService.getAttendanceReport({
        companyId,
        branchId: filters.branchId,
        departmentId: filters.departmentId,
        employeeId: filters.employeeId,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
        attendanceStatus: filters.status || 'all',
        reportType,
      }),
    ])
      .then(([masterRes, empRes, reportRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setEmployees(empRes);
        setRows((reportRes.rows || []).map((r, i) => ({ ...r, rowId: `att-row-${i}` })));
      })
      .catch((err) => {
        if (active) addToast({ title: 'Report failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, filters, reportType, addToast]);

  const activeTitle =
    ATTENDANCE_REPORT_TYPES.find((t) => t.value === reportType)?.label || 'Attendance Report';

  let tableColumns = [];
  if (reportType === 'department') {
    tableColumns = [
      { key: 'departmentName', header: 'Department', sortable: true },
      { key: 'employeeCount', header: 'Employees', align: 'right' },
      { key: 'present', header: 'Present', align: 'right' },
      { key: 'absent', header: 'Absent', align: 'right' },
      { key: 'leave', header: 'Leave', align: 'right' },
      { key: 'halfDay', header: 'Half Day', align: 'right' },
      { key: 'lateCount', header: 'Late', align: 'right' },
      { key: 'unmarked', header: 'Unmarked', align: 'right' },
    ];
  } else if (reportType === 'employee' || reportType === 'monthly') {
    tableColumns = [
      { key: 'employeeCode', header: 'Code', sortable: true },
      { key: 'employeeName', header: 'Employee', sortable: true },
      { key: 'departmentName', header: 'Department' },
      { key: 'present', header: 'Present', align: 'right' },
      { key: 'absent', header: 'Absent', align: 'right' },
      { key: 'leave', header: 'Leave', align: 'right' },
      { key: 'halfDay', header: 'Half Day', align: 'right' },
      { key: 'lateCount', header: 'Late', align: 'right' },
      { key: 'unmarked', header: 'Unmarked', align: 'right' },
    ];
  } else {
    tableColumns = [
      { key: 'date', header: 'Date', sortable: true },
      { key: 'employeeCode', header: 'Code' },
      { key: 'employeeName', header: 'Employee', sortable: true },
      { key: 'departmentName', header: 'Department' },
      { key: 'status', header: 'Status', sortable: true },
      { key: 'checkInTime', header: 'In', render: (_, r) => r.checkInTime || '—' },
      { key: 'checkOutTime', header: 'Out', render: (_, r) => r.checkOutTime || '—' },
      { key: 'workingHours', header: 'Hours', render: (_, r) => r.workingHours || '—' },
    ];
  }

  return (
    <div className="screen-pay-att-report">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Attendance Reports' },
        ]}
      />

      <div className="screen-pay-att-report__header">
        <div>
          <h1>{activeTitle}</h1>
          <p>Export daily registers, monthly muster rolls, late logs, or unmarked registers.</p>
        </div>
        <div className="screen-pay-att-report__actions">
          <Button
            variant="outline"
            icon={Download}
            onClick={() =>
              attendanceReportService.exportReportCsv({
                reportType,
                rows,
                fromDate: filters.fromDate,
                toDate: filters.toDate,
              })
            }
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            icon={Printer}
            onClick={() =>
              attendanceReportService.downloadReportPdf({
                company: selectedCompany,
                reportType,
                rows,
                fromDate: filters.fromDate,
                toDate: filters.toDate,
              })
            }
          >
            Download PDF
          </Button>
          <ReportDocumentActions
            documentType="attendance-report"
            companyId={companyId}
            branchId={filters.branchId}
            query={{ ...filters, reportType }}
            reportData={{ rows }}
          />
        </div>
      </div>

      <div className="screen-pay-att-report__typebar">
        <SearchableDropdown
          label="Report View"
          clearable={false}
          options={ATTENDANCE_REPORT_TYPES}
          value={reportType}
          onChange={(val) => setReportType(val || 'monthly')}
        />
      </div>

      <PayrollReportFilters
        branches={masters.branches}
        departments={masters.departments}
        employees={employees}
        filters={filters}
        onChange={setFilters}
        onReset={() =>
          setFilters({
            branchId: 'ALL',
            departmentId: '',
            employeeId: '',
            status: 'all',
            fromDate: defaultRange.fromDate,
            toDate: defaultRange.toDate,
          })
        }
        showEmployee
        showStatus
        statusOptions={[
          { value: 'all', label: 'All Statuses' },
          ...ATTENDANCE_STATUSES.map((s) => ({ value: s, label: s })),
        ]}
      />

      <DataTable
        columns={tableColumns}
        data={rows}
        rowKey="rowId"
        emptyTitle="No report rows for selected range"
      />
    </div>
  );
}

export default AttendanceReport;
