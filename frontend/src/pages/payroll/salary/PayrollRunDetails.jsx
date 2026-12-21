import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileText } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable, EmptyState } from '../../../components';
import { PayrollStatusBadge, PayrollSummaryCards } from '../../../components/payroll';
import { payrollProcessingService } from '../../../services/payrollProcessingService';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './PayrollRunDetails.css';

export function PayrollRunDetails() {
  const { runId } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [run, setRun] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');

  useEffect(() => {
    if (!companyId || !runId) return undefined;
    let active = true;
    payrollProcessingService
      .getPayrollRunDetails(runId, companyId)
      .then((res) => {
        if (!active) return;
        setRun(res);
        setLoadedKey(runId);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, runId, addToast]);

  const handleFinalize = async () => {
    try {
      const updated = await payrollProcessingService.finalizePayroll(runId);
      setRun(updated);
      addToast({ title: 'Batch Finalized', message: updated.runNumber, type: 'success' });
    } catch (err) {
      addToast({ title: 'Finalization Failed', message: err.message, type: 'error' });
    }
  };

  if (loadedKey === runId && !run) {
    return (
      <EmptyState
        title="Payroll run not found"
        actionLabel="Back to Salary Processing"
        onAction={() => navigate('/payroll/salary/process')}
      />
    );
  }

  const columns = [
    { key: 'employeeCode', header: 'Code' },
    { key: 'employeeName', header: 'Employee' },
    { key: 'paidDays', header: 'Paid Days', align: 'right' },
    { key: 'unpaidDays', header: 'Unpaid Days', align: 'right' },
    { key: 'grossEarnings', header: 'Pro-Rated Gross', align: 'right', render: (_, r) => formatCurrencyINR(r.grossEarnings) },
    { key: 'totalDeductions', header: 'Deductions', align: 'right', render: (_, r) => formatCurrencyINR(r.totalDeductions) },
    { key: 'netPay', header: 'Net Pay', align: 'right', render: (_, r) => <strong>{formatCurrencyINR(r.netPay)}</strong> },
    {
      key: 'payslipId',
      header: 'Payslip',
      render: (_, r) => (
        <Button
          size="sm"
          variant="outline"
          icon={FileText}
          onClick={() => navigate(`/payroll/payslips/${run.id}__${r.employeeId}`)}
        >
          View Payslip
        </Button>
      ),
    },
  ];

  return (
    <div className="screen-pay-run-det">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Salary Processing', to: '/payroll/salary/process' },
          { label: run?.runNumber || runId },
        ]}
      />

      <div className="screen-pay-run-det__header">
        <div>
          <h1>
            {run?.runNumber || 'Payroll Run'} — {run?.periodLabel || ''}
          </h1>
          <PayrollStatusBadge status={run?.status || 'Calculated'} />
        </div>
        <div className="screen-pay-run-det__actions">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/payroll/salary/process')}>
            Back
          </Button>
          {run && run.status !== 'Finalized' && run.status !== 'Cancelled' && (
            <Button variant="primary" icon={CheckCircle2} onClick={handleFinalize}>
              Finalize Run
            </Button>
          )}
        </div>
      </div>

      {run && (
        <PayrollSummaryCards
          columns={3}
          cards={[
            {
              key: 'emp',
              label: 'Employees Included',
              value: run.summary?.configuredEmployees ?? (run.lines || []).length,
              icon: 'users',
              tone: 'info',
            },
            {
              key: 'gross',
              label: 'Total Pro-Rated Gross',
              currency: run.summary?.grossEarnings || 0,
              icon: 'currency',
              tone: 'neutral',
            },
            {
              key: 'net',
              label: 'Total Net Pay (Demo)',
              currency: run.summary?.netPayable || 0,
              icon: 'currency',
              tone: 'success',
            },
          ]}
        />
      )}

      <Card title="Employee Payroll Lines">
        <DataTable columns={columns} data={run?.lines || []} rowKey="employeeId" />
      </Card>
    </div>
  );
}

export default PayrollRunDetails;
