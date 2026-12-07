import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  Card,
  Checkbox,
  DatePicker,
  InputField,
  SearchableDropdown,
} from '../../../components';
import { employeeService, EMPLOYMENT_TYPES } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import './EmployeeForm.css';

export function EmployeeForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [masters, setMasters] = useState({
    branches: [],
    departments: [],
    designations: [],
    shifts: [],
  });
  const [managers, setManagers] = useState([]);
  const [form, setForm] = useState({
    code: '',
    name: '',
    branchId: activeBranch && activeBranch !== 'ALL' ? activeBranch : 'BHIMAVARAM',
    departmentId: 'DEPT-SCS',
    designation: '',
    employmentType: 'Permanent',
    joiningDate: getPayrollTodayISO(),
    shiftId: 'SHF-DAY',
    reportingManagerId: '',
    status: 'Active',
    exitDate: '',
    email: '',
    mobile: '',
    address: '',
    leaveEligible: true,
    payrollEligible: true,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({ companyId }),
      isEdit ? employeeService.getEmployeeById(id, companyId) : employeeService.generateNextEmployeeCode(companyId),
    ])
      .then(([masterRes, empList, thirdRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setManagers(empList.filter((e) => e.id !== id));
        if (isEdit && thirdRes) {
          setForm({
            code: thirdRes.code || '',
            name: thirdRes.name || '',
            branchId: thirdRes.branchId || 'BR-HYD',
            departmentId: thirdRes.departmentId || 'DEPT-MEDIA',
            designation: thirdRes.designation || thirdRes.role || '',
            employmentType: thirdRes.employmentType || 'Permanent',
            joiningDate: thirdRes.joiningDate || getPayrollTodayISO(),
            shiftId: thirdRes.shiftId || 'SHIFT-GEN',
            reportingManagerId: thirdRes.reportingManagerId || '',
            status: thirdRes.status || 'Active',
            exitDate: thirdRes.exitDate || '',
            email: thirdRes.email || '',
            mobile: thirdRes.mobile || thirdRes.phone || '',
            address: thirdRes.address || '',
            leaveEligible: thirdRes.leaveEligible !== false,
            payrollEligible: thirdRes.payrollEligible !== false,
          });
        } else if (!isEdit) {
          setForm((prev) => ({ ...prev, code: prev.code || thirdRes }));
        }
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, id, isEdit, addToast]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const deptName =
        (masters.departments || []).find((d) => d.id === form.departmentId)?.name || '';
      const payload = {
        ...form,
        companyId,
        departmentName: deptName,
      };
      const saved = isEdit
        ? await employeeService.updateEmployee(id, payload)
        : await employeeService.createEmployee(payload);
      addToast({
        title: isEdit ? 'Employee Updated' : 'Employee Created',
        message: `${saved.name} (${saved.code}) saved to shared master.`,
        type: 'success',
      });
      navigate(`/payroll/employees/${saved.id}`);
    } catch (err) {
      if (err.fieldErrors) setErrors(err.fieldErrors);
      addToast({ title: 'Save Failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="screen-pay-emp-form">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Employees', to: '/payroll/employees' },
          { label: isEdit ? 'Edit Employee' : 'New Employee' },
        ]}
      />

      <div className="screen-pay-emp-form__header">
        <div>
          <h1>{isEdit ? 'Edit Employee Profile' : 'Create Employee Profile'}</h1>
          <p>
            Changes update the shared Employee Master used across Order Forms, Release Orders,
            Recovery, Attendance, and Leave.
          </p>
        </div>
        <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/payroll/employees')}>
          Back to Directory
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="screen-pay-emp-form__form">
        <Card title="Personal &amp; Official Details">
          <div className="screen-pay-emp-form__grid">
            <InputField
              label="Employee Code"
              required
              value={form.code}
              onChange={(e) => setField('code', e.target.value)}
              error={errors.code}
            />
            <InputField
              label="Full Name"
              required
              value={form.name}
              onChange={(e) => setField('name', e.target.value)}
              error={errors.name}
            />
            <SearchableDropdown
              label="Branch"
              required
              clearable={false}
              options={(masters.branches || []).map((b) => ({ value: b.id, label: b.name }))}
              value={form.branchId}
              onChange={(val) => setField('branchId', val || '')}
              error={errors.branchId}
            />
            <SearchableDropdown
              label="Department"
              required
              clearable={false}
              options={(masters.departments || []).map((d) => ({ value: d.id, label: d.name }))}
              value={form.departmentId}
              onChange={(val) => setField('departmentId', val || '')}
              error={errors.departmentId}
            />
            <SearchableDropdown
              label="Designation / Role"
              clearable={false}
              options={(masters.designations || []).map((d) => ({
                value: d.name || d,
                label: d.name || d,
              }))}
              value={form.designation}
              onChange={(val) => setField('designation', val || '')}
            />
            <SearchableDropdown
              label="Employment Type"
              clearable={false}
              options={EMPLOYMENT_TYPES.map((t) => ({ value: t, label: t }))}
              value={form.employmentType}
              onChange={(val) => setField('employmentType', val || 'Permanent')}
            />
            <DatePicker
              label="Joining Date"
              required
              value={form.joiningDate}
              onChange={(e) => setField('joiningDate', e.target.value)}
              error={errors.joiningDate}
            />
            <SearchableDropdown
              label="Work Shift"
              clearable={false}
              options={(masters.shifts || []).map((s) => ({
                value: s.id,
                label: `${s.name} (${s.startTime}-${s.endTime})`,
              }))}
              value={form.shiftId}
              onChange={(val) => setField('shiftId', val || 'SHIFT-GEN')}
            />
            <SearchableDropdown
              label="Reporting Manager"
              options={[
                { value: '', label: 'None (Top Level)' },
                ...managers.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` })),
              ]}
              value={form.reportingManagerId}
              onChange={(val) => setField('reportingManagerId', val || '')}
            />
            <SearchableDropdown
              label="Employment Status"
              clearable={false}
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'On Notice', label: 'On Notice' },
                { value: 'Inactive', label: 'Inactive' },
                { value: 'Resigned', label: 'Resigned' },
              ]}
              value={form.status}
              onChange={(val) => setField('status', val || 'Active')}
            />
            <DatePicker
              label="Exit / Relieving Date (Optional)"
              value={form.exitDate}
              onChange={(e) => setField('exitDate', e.target.value)}
              helperText="Leave blank for active employees"
            />
          </div>
        </Card>

        <Card title="Contact &amp; Policy Eligibility">
          <div className="screen-pay-emp-form__grid">
            <InputField
              label="Work Email"
              type="email"
              value={form.email}
              onChange={(e) => setField('email', e.target.value)}
              error={errors.email}
            />
            <InputField
              label="Phone Number"
              value={form.mobile}
              onChange={(e) => setField('mobile', e.target.value)}
              error={errors.mobile}
            />
            <InputField
              label="Communication Address"
              value={form.address}
              onChange={(e) => setField('address', e.target.value)}
            />
          </div>

          <div className="screen-pay-emp-form__checks">
            <Checkbox
              label="Eligible for Leave &amp; Optional Holiday Accruals"
              checked={form.leaveEligible}
              onChange={(e) => setField('leaveEligible', e.target.checked)}
            />
            <Checkbox
              label="Include in Optional Salary Processing Runs"
              checked={form.payrollEligible}
              onChange={(e) => setField('payrollEligible', e.target.checked)}
            />
          </div>
        </Card>

        <div className="screen-pay-emp-form__actions">
          <Button variant="outline" onClick={() => navigate('/payroll/employees')}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" icon={Save} loading={saving}>
            {isEdit ? 'Save Changes' : 'Create Employee'}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default EmployeeForm;
