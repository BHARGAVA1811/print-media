import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calculator, CheckCircle2, Eye, Lock, Save } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable, SearchableDropdown } from '../../../components';
import { PayrollStatusBadge } from '../../../components/payroll';
import { payrollProcessingService } from '../../../services/payrollProcessingService';
import { employeeService } from '../../../services/employeeService';
import { payrollService } from '../../../services/payrollService';
import { PRORATION_BASES } from '../../../utils/payrollCalculationUtils';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './SalaryProcessing.css';

const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export function SalaryProcessing() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [baseYear] = useState(() => Number(getPayrollTodayISO().slice(0, 4)));
  const [enabled, setEnabled] = useState(() => payrollService.getConfigSync().salaryModuleEnabled);
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [year, setYear] = useState(() => Number(getPayrollTodayISO().slice(0, 4)));
  const [month, setMonth] = useState(() => Number(getPayrollTodayISO().slice(5, 7)));
  const [prorationBasis, setProrationBasis] = useState('CALENDAR_DAYS');

  const [masters, setMasters] = useState({ branches: [] });
  const [batches, setBatches] = useState([]);
  const [preview, setPreview] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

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
      payrollProcessingService.getPayrollBatches({ companyId }),
    ])
      .then(([masterRes, batchRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setBatches(batchRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, enabled, refreshTick, addToast]);

  if (!enabled) {
    return (
      <div className="screen-pay-sal-proc">
        <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Salary Processing' }]} />
        <Card>
          <div className="screen-pay-sal-proc__gate">
            <Lock size={34} />
            <h2>Optional Salary Processing Demo Is Disabled</h2>
            <p>Enable Salary Demo on Payroll Dashboard to compute monthly salary runs and payslips.</p>
            <Button variant="primary" onClick={() => navigate('/payroll')}>
              Go to Payroll Dashboard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const handleCalculate = async () => {
    try {
      const calc = await payrollProcessingService.calculatePayroll({
        companyId,
        branchId,
        year,
        month,
        prorationBasis,
      });
      setPreview(calc);
      addToast({
        title: 'Calculation Ready',
        message: `${calc.lines.filter((l) => l.valid).length} configured staff calculated for ${calc.periodLabel}.`,
        type: 'info',
      });
    } catch (err) {
      addToast({ title: 'Calculation Failed', message: err.message, type: 'error' });
    }
  };

  const handleSaveDraft = async () => {
    if (!preview) return;
    try {
      const saved = await payrollProcessingService.savePayrollDraft(preview);
      addToast({ title: 'Payroll Draft Saved', message: saved.runNumber, type: 'success' });
      setRefreshTick((t) => t + 1);
      navigate(`/payroll/salary/runs/${saved.id}`);
    } catch (err) {
      addToast({ title: 'Save Failed', message: err.message, type: 'error' });
    }
  };

  const handleFinalize = async () => {
    if (!preview) return;
    try {
      const saved = await payrollProcessingService.savePayrollDraft(preview);
      const finalized = await payrollProcessingService.finalizePayroll(saved.id);
      addToast({
        title: 'Payroll Batch Finalized',
        message: `${finalized.runNumber} finalized with Payslips issued (No bank payout or ledger voucher).`,
        type: 'success',
      });
      setRefreshTick((t) => t + 1);
      navigate(`/payroll/salary/runs/${finalized.id}`);
    } catch (err) {
      addToast({ title: 'Finalization Failed', message: err.message, type: 'error' });
    }
  };

  const validPreviewLines = (preview?.lines || []).filter((l) => l.valid);

  const previewColumns = [
    { key: 'employeeCode', header: 'Code' },
    { key: 'employeeName', header: 'Employee' },
    { key: 'paidDays', header: 'Paid Days', align: 'right' },
    { key: 'unpaidDays', header: 'Unpaid Days', align: 'right' },
    { key: 'grossEarnings', header: 'Gross', align: 'right', render: (_, r) => formatCurrencyINR(r.grossEarnings) },
    { key: 'totalDeductions', header: 'Deductions', align: 'right', render: (_, r) => formatCurrencyINR(r.totalDeductions) },
    { key: 'netPay', header: 'Net Pay', align: 'right', render: (_, r) => <strong>{formatCurrencyINR(r.netPay)}</strong> },
  ];

  const batchColumns = [
    { key: 'runNumber', header: 'Run #' },
    { key: 'periodLabel', header: 'Period' },
    {
      key: 'lines',
      header: 'Employees',
      align: 'right',
      render: (_, r) => r.summary?.configuredEmployees ?? (r.lines || []).length,
    },
    {
      key: 'netPayable',
      header: 'Total Net Pay',
      align: 'right',
      render: (_, r) => formatCurrencyINR(r.summary?.netPayable || 0),
    },
    { key: 'status', header: 'Status', render: (_, r) => <PayrollStatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'View',
      render: (_, r) => (
        <Button size="sm" variant="outline" icon={Eye} onClick={() => navigate(`/payroll/salary/runs/${r.id}`)}>
          Run Details
        </Button>
      ),
    },
  ];

  return (
    <div className="screen-pay-sal-proc">
      <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Salary Processing' }]} />

      <div className="screen-pay-sal-proc__header">
        <div>
          <h1>Monthly Salary Processing (Demo)</h1>
          <p>
            Single-pass integer-paise calculation from attendance &amp; approved leaves. Never alters
            Accounts Ledgers or initiates real payouts.
          </p>
        </div>
      </div>

      <Card title="Run Parameters">
        <div className="screen-pay-sal-proc__params">
          <SearchableDropdown
            label="Month"
            clearable={false}
            options={MONTH_OPTIONS}
            value={month}
            onChange={(val) => setMonth(Number(val) || 1)}
          />
          <SearchableDropdown
            label="Year"
            clearable={false}
            options={[
              { value: baseYear, label: String(baseYear) },
              { value: baseYear + 1, label: String(baseYear + 1) },
            ]}
            value={year}
            onChange={(val) => setYear(Number(val) || baseYear)}
          />
          <SearchableDropdown
            label="Branch"
            clearable={false}
            options={[
              { value: 'ALL', label: 'All Branches' },
              ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
            ]}
            value={branchId}
            onChange={(val) => setBranchId(val || 'ALL')}
          />
          <SearchableDropdown
            label="Proration Basis"
            clearable={false}
            options={PRORATION_BASES}
            value={prorationBasis}
            onChange={(val) => setProrationBasis(val || 'CALENDAR_DAYS')}
          />
          <Button variant="primary" icon={Calculator} onClick={handleCalculate}>
            Calculate Preview
          </Button>
        </div>
      </Card>

      {preview && (
        <Card
          title={`Calculated Preview — ${preview.periodLabel}`}
          subtitle={`Total Net: ${formatCurrencyINR(preview.summary?.netPayable || 0)} across ${validPreviewLines.length} employee(s)`}
          headerActions={
            <div className="screen-pay-sal-proc__actions">
              <Button variant="outline" icon={Save} onClick={handleSaveDraft}>
                Save Draft Run
              </Button>
              <Button variant="primary" icon={CheckCircle2} onClick={handleFinalize}>
                Finalize &amp; Issue Payslips
              </Button>
            </div>
          }
        >
          <DataTable columns={previewColumns} data={validPreviewLines} rowKey="employeeId" />
        </Card>
      )}

      <Card title="Payroll Run History">
        <DataTable columns={batchColumns} data={batches} rowKey="id" emptyTitle="No payroll batches saved yet" />
      </Card>
    </div>
  );
}

export default SalaryProcessing;
