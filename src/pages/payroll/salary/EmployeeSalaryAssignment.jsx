import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Save } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable, DatePicker, InputField, SearchableDropdown } from '../../../components';
import { salaryAssignmentService } from '../../../services/salaryAssignmentService';
import { salaryStructureService } from '../../../services/salaryStructureService';
import { employeeService } from '../../../services/employeeService';
import { payrollService } from '../../../services/payrollService';
import { formatCurrencyINR } from '../../../utils/formatters';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './EmployeeSalaryAssignment.css';

export function EmployeeSalaryAssignment() {
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [enabled, setEnabled] = useState(() => payrollService.getConfigSync().salaryModuleEnabled);
  const [employees, setEmployees] = useState([]);
  const [structures, setStructures] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const [form, setForm] = useState({
    employeeId: '',
    structureId: '',
    basicOverride: '',
    effectiveFrom: getPayrollTodayISO(),
  });

  useEffect(() => {
    const syncFlag = () => setEnabled(payrollService.getConfigSync().salaryModuleEnabled);
    window.addEventListener('pay-config-changed', syncFlag);
    return () => window.removeEventListener('pay-config-changed', syncFlag);
  }, []);

  useEffect(() => {
    if (!companyId || !enabled) return undefined;
    let active = true;
    Promise.all([
      employeeService.getEmployees({ companyId }),
      salaryStructureService.getSalaryStructures(companyId),
      salaryAssignmentService.getAllAssignments({ companyId }),
    ])
      .then(([empRes, stRes, asRes]) => {
        if (!active) return;
        setEmployees(empRes.filter((e) => e.status !== 'Inactive'));
        setStructures(stRes);
        setAssignments(asRes);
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
      <div className="screen-pay-sal-assign">
        <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Salary Assignments' }]} />
        <Card>
          <div className="screen-pay-sal-assign__gate">
            <Lock size={34} />
            <h2>Optional Salary Demo Is Disabled</h2>
            <p>Enable Salary Demo from Payroll Dashboard or Salary Structures to assign employee pay templates.</p>
            <Button variant="primary" onClick={() => navigate('/payroll')}>
              Go to Payroll Dashboard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const handleAssign = async (e) => {
    e.preventDefault();
    try {
      const overrides =
        form.basicOverride !== '' && Number(form.basicOverride) > 0
          ? { BASIC: Number(form.basicOverride) }
          : {};
      await salaryAssignmentService.assignSalaryStructure({
        companyId,
        employeeId: form.employeeId,
        structureId: form.structureId,
        effectiveFrom: form.effectiveFrom,
        componentOverrides: overrides,
      });
      addToast({ title: 'Salary Assigned', message: 'Compensation assignment updated.', type: 'success' });
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Assignment Failed', message: err.message, type: 'error' });
    }
  };

  const columns = [
    {
      key: 'employeeName',
      header: 'Employee',
      render: (_, r) => `${r.employeeCode} — ${r.employeeName}`,
    },
    { key: 'structureName', header: 'Structure' },
    {
      key: 'monthlyGrossSalary',
      header: 'Monthly Gross',
      align: 'right',
      render: (_, r) => formatCurrencyINR(r.monthlyGrossSalary),
    },
    {
      key: 'estimatedMonthlyNet',
      header: 'Est. Monthly Net',
      align: 'right',
      render: (_, r) => formatCurrencyINR(r.estimatedMonthlyNet),
    },
    { key: 'effectiveFrom', header: 'Effective From' },
    { key: 'status', header: 'Status' },
  ];

  return (
    <div className="screen-pay-sal-assign">
      <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Salary Assignments' }]} />

      <div className="screen-pay-sal-assign__header">
        <div>
          <h1>Employee Salary Assignment (Demo)</h1>
          <p>Assign salary structures and optional BASIC overrides for demonstration runs.</p>
        </div>
      </div>

      <Card title="Assign / Revise Employee Salary">
        <form className="screen-pay-sal-assign__form" onSubmit={handleAssign}>
          <SearchableDropdown
            label="Employee"
            required
            clearable={false}
            options={employees.map((e) => ({ value: e.id, label: `${e.code} — ${e.name}` }))}
            value={form.employeeId}
            onChange={(val) => setForm((prev) => ({ ...prev, employeeId: val || '' }))}
          />
          <SearchableDropdown
            label="Salary Structure"
            required
            clearable={false}
            options={structures.map((s) => ({ value: s.id, label: s.name }))}
            value={form.structureId}
            onChange={(val) => setForm((prev) => ({ ...prev, structureId: val || '' }))}
          />
          <InputField
            label="Optional Basic Override (INR)"
            type="number"
            min="0"
            value={form.basicOverride}
            onChange={(e) => setForm((prev) => ({ ...prev, basicOverride: e.target.value }))}
            placeholder="Leave blank for template default"
          />
          <DatePicker
            label="Effective From"
            required
            value={form.effectiveFrom}
            onChange={(e) => setForm((prev) => ({ ...prev, effectiveFrom: e.target.value }))}
          />
          <div className="screen-pay-sal-assign__submit">
            <Button type="submit" variant="primary" icon={Save}>
              Assign Salary
            </Button>
          </div>
        </form>
      </Card>

      <DataTable columns={columns} data={assignments} rowKey="id" />
    </div>
  );
}

export default EmployeeSalaryAssignment;
