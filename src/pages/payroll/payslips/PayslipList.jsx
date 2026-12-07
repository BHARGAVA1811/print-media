import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, Lock } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable } from '../../../components';
import { PayrollReportFilters, PayrollStatusBadge } from '../../../components/payroll';
import { payslipService } from '../../../services/payslipService';
import { employeeService } from '../../../services/employeeService';
import { payrollService } from '../../../services/payrollService';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './PayslipList.css';

export function PayslipList() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [enabled, setEnabled] = useState(() => payrollService.getConfigSync().salaryModuleEnabled);
  const [filters, setFilters] = useState({
    branchId: activeBranch || 'ALL',
    departmentId: '',
    employeeId: '',
    status: 'all',
  });
  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [employees, setEmployees] = useState([]);
  const [payslips, setPayslips] = useState([]);

  useEffect(() => {
    const syncFlag = () => setEnabled(payrollService.getConfigSync().salaryModuleEnabled);
    window.addEventListener('pay-config-changed', syncFlag);
    return () => window.removeEventListener('pay-config-changed', syncFlag);
  }, []);

  useEffect(() => {
    if (!companyId || !enabled) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({ companyId }),
      payslipService.getPayslips({
        companyId,
        branchId: filters.branchId,
        departmentId: filters.departmentId,
        employeeId: filters.employeeId,
        status: filters.status || 'all',
      }),
    ])
      .then(([masterRes, empRes, slipRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setEmployees(empRes);
        setPayslips(slipRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, enabled, filters, addToast]);

  if (!enabled) {
    return (
      <div className="screen-pay-slips">
        <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Payslips' }]} />
        <Card>
          <div className="screen-pay-slips__gate">
            <Lock size={34} />
            <h2>Optional Payslips Demo Is Disabled</h2>
            <p>Enable Salary Demo on Payroll Dashboard and finalize a salary run to generate payslips.</p>
            <Button variant="primary" onClick={() => navigate('/payroll')}>
              Go to Payroll Dashboard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const columns = [
    { key: 'payslipNumber', header: 'Payslip #', sortable: true },
    { key: 'periodLabel', header: 'Period', sortable: true },
    {
      key: 'employeeName',
      header: 'Employee',
      render: (_, r) => `${r.employeeCode} — ${r.employeeName}`,
    },
    { key: 'paidDays', header: 'Paid Days', align: 'right' },
    { key: 'netPay', header: 'Net Pay', align: 'right', render: (_, r) => <strong>{formatCurrencyINR(r.netPay)}</strong> },
    { key: 'status', header: 'Status', render: (_, r) => <PayrollStatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, r) => (
        <div className="screen-pay-slips__actions">
          <Button size="sm" variant="outline" icon={Eye} onClick={() => navigate(`/payroll/payslips/${r.id}`)}>
            View
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={Download}
            onClick={() => payslipService.downloadPayslipPdf(r, selectedCompany)}
          >
            PDF
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="screen-pay-slips">
      <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Payslips' }]} />

      <div className="screen-pay-slips__header">
        <div>
          <h1>Employee Payslips (Demo)</h1>
          <p>View and download printable demonstration payslips from finalized or draft runs.</p>
        </div>
      </div>

      <PayrollReportFilters
        branches={masters.branches}
        departments={masters.departments}
        employees={employees}
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters({ branchId: 'ALL', departmentId: '', employeeId: '', status: 'all' })}
        showDateRange={false}
        showEmployee
        showStatus
        statusOptions={[
          { value: 'all', label: 'All Statuses' },
          { value: 'Calculated', label: 'Calculated (Draft)' },
          { value: 'Finalized', label: 'Finalized' },
        ]}
      />

      <DataTable
        columns={columns}
        data={payslips}
        rowKey="id"
        emptyTitle="No payslips generated yet"
        emptyDescription="Run Monthly Salary Processing to generate draft or finalized payslips."
      />
    </div>
  );
}

export default PayslipList;
