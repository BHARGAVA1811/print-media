import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit3, Lock, Plus } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable } from '../../../components';
import { PayrollStatusBadge } from '../../../components/payroll';
import { salaryStructureService } from '../../../services/salaryStructureService';
import { payrollService } from '../../../services/payrollService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './SalaryStructureList.css';

export function SalaryStructureList() {
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [enabled, setEnabled] = useState(() => payrollService.getConfigSync().salaryModuleEnabled);
  const [structures, setStructures] = useState([]);

  useEffect(() => {
    const syncFlag = () => setEnabled(payrollService.getConfigSync().salaryModuleEnabled);
    window.addEventListener('pay-config-changed', syncFlag);
    return () => window.removeEventListener('pay-config-changed', syncFlag);
  }, []);

  useEffect(() => {
    if (!companyId || !enabled) return undefined;
    let active = true;
    salaryStructureService
      .getSalaryStructures(companyId)
      .then((res) => {
        if (active) setStructures(res);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, enabled, addToast]);

  const handleEnableDemo = async () => {
    await payrollService.setSalaryModuleEnabled(true);
    setEnabled(true);
    addToast({
      title: 'Salary Demo Enabled',
      message: 'Demonstration salary templates and runs are now unlocked.',
      type: 'info',
    });
  };

  if (!enabled) {
    return (
      <div className="screen-pay-sal-list">
        <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Salary Structures' }]} />
        <Card>
          <div className="screen-pay-sal-list__gate">
            <Lock size={34} />
            <h2>Optional Salary &amp; Payslip Demo Is Disabled</h2>
            <p>
              Core Phase 10 delivery focuses on Employee Master, Attendance, Leave &amp; Holidays. You
              can enable the isolated demonstration Salary module below to inspect salary templates,
              monthly proration, and draft/finalized payslips.
            </p>
            <Button variant="primary" onClick={handleEnableDemo}>
              Enable Salary Demo
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const columns = [
    { key: 'name', header: 'Structure Name', sortable: true },
    { key: 'code', header: 'Code' },
    {
      key: 'components',
      header: 'Components',
      render: (_, r) => `${(r.components || []).length} rule(s)`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (_, r) => <PayrollStatusBadge status={r.status || 'Active'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, r) => (
        <Button
          size="sm"
          variant="outline"
          icon={Edit3}
          onClick={() => navigate(`/payroll/salary/structures/${r.id}/edit`)}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="screen-pay-sal-list">
      <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Salary Structures' }]} />
      <div className="screen-pay-sal-list__header">
        <div>
          <h1>Salary Structure Templates (Demo)</h1>
          <p>Define fixed, % of Basic, and % of Gross earning/deduction component formulas.</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => navigate('/payroll/salary/structures/new')}>
          New Structure
        </Button>
      </div>

      <DataTable columns={columns} data={structures} rowKey="id" />
    </div>
  );
}

export default SalaryStructureList;
