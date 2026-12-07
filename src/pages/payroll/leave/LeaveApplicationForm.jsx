import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PlusCircle, Save, Star, X } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  Card,
  Checkbox,
  DatePicker,
  InputField,
  SearchableDropdown,
} from '../../../components';
import { LeaveBalanceCards } from '../../../components/payroll';
import { leaveService } from '../../../services/leaveService';
import { leavePolicyService } from '../../../services/leavePolicyService';
import { leaveBalanceService } from '../../../services/leaveBalanceService';
import { employeeService } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useApp } from '../../../hooks/useApp';
import { useToast } from '../../../hooks/useToast';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import { formatDateDDMMYYYY } from '../../../utils/dateUtils';
import './LeaveApplicationForm.css';

export function LeaveApplicationForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { isFavorite, toggleFavorite } = useApp();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const initialEmpId = searchParams.get('employeeId') || '';

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [employees, setEmployees] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [balances, setBalances] = useState([]);

  const [form, setForm] = useState({
    branchId: activeBranch && activeBranch !== 'ALL' ? activeBranch : 'BHIMAVARAM',
    departmentId: 'DEPT-SCS',
    employeeId: initialEmpId,
    applicationDate: getPayrollTodayISO(),
    leaveTypeCode: 'CL',
    fromDate: getPayrollTodayISO(),
    toDate: getPayrollTodayISO(),
    isHalfDay: false,
    halfDaySession: 'First Half',
    reason: '',
    contactAddress: '',
    contactPhone: '',
  });
  const [daySummary, setDaySummary] = useState({
    days: 1,
    excludedWeeklyOffs: 0,
    excludedHolidays: 0,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({ companyId }),
      leavePolicyService.getLeavePolicies({ companyId }),
      isEdit ? leaveService.getLeaveApplicationById(id, companyId) : Promise.resolve(null),
    ])
      .then(([masterRes, empRes, polRes, existing]) => {
        if (!active) return;
        setMasters(masterRes);
        setEmployees(empRes);
        setPolicies(polRes.filter((p) => p.status !== 'Inactive' && p.leaveTypeCode !== 'OPT'));
        if (existing) {
          setForm({
            branchId: existing.branchId || 'BR-HYD',
            departmentId: existing.departmentId || 'DEPT-MEDIA',
            employeeId: existing.employeeId || '',
            applicationDate: existing.applicationDate || getPayrollTodayISO(),
            leaveTypeCode: existing.leaveTypeCode || 'CL',
            fromDate: existing.fromDate || getPayrollTodayISO(),
            toDate: existing.toDate || getPayrollTodayISO(),
            isHalfDay: Boolean(existing.isHalfDay),
            halfDaySession: existing.halfDaySession || 'First Half',
            reason: existing.reason || '',
            contactAddress: existing.contactAddress || '',
            contactPhone: existing.contactPhone || '',
          });
        } else if (initialEmpId) {
          const target = empRes.find((e) => e.id === initialEmpId);
          if (target) {
            setForm((prev) => ({
              ...prev,
              branchId: target.branchId,
              departmentId: target.departmentId,
              employeeId: target.id,
              contactAddress: prev.contactAddress || target.address || '',
              contactPhone: prev.contactPhone || target.mobile || '',
            }));
          }
        }
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, id, isEdit, initialEmpId, addToast]);

  useEffect(() => {
    if (!companyId || !form.employeeId) return undefined;
    let active = true;
    leaveBalanceService
      .getLeaveBalance({ companyId, employeeId: form.employeeId })
      .then((res) => {
        if (active) setBalances(Array.isArray(res) ? res : res ? [res] : []);
      });
    return () => {
      active = false;
    };
  }, [companyId, form.employeeId]);

  useEffect(() => {
    if (!companyId || !form.fromDate || !form.toDate) return undefined;
    let active = true;
    leaveService
      .calculateLeaveDays({
        companyId,
        branchId: form.branchId,
        leaveTypeCode: form.leaveTypeCode,
        fromDate: form.fromDate,
        toDate: form.toDate,
        isHalfDay: form.isHalfDay,
      })
      .then((res) => {
        if (active) setDaySummary(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, form.branchId, form.leaveTypeCode, form.fromDate, form.toDate, form.isHalfDay]);

  const filteredEmployees = employees.filter(
    (e) =>
      e.status !== 'Inactive' &&
      (!form.branchId || form.branchId === 'ALL' || e.branchId === form.branchId) &&
      (!form.departmentId || e.departmentId === form.departmentId)
  );

  const selectedBalance = balances.find((b) => b.leaveTypeCode === form.leaveTypeCode);
  const availDays = selectedBalance ? Number(selectedBalance.availableBalance || 0) : 0;
  const activePolicy = policies.find((p) => p.leaveTypeCode === form.leaveTypeCode);
  const requestedDays = Number(daySummary.days || 0);
  const estLossOfPay = activePolicy?.isLossOfPay
    ? requestedDays
    : Math.max(0, Number((requestedDays - Math.max(0, availDays)).toFixed(2)));

  const handleEmployeeSelect = (empId) => {
    const emp = employees.find((e) => e.id === empId);
    setForm((prev) => ({
      ...prev,
      employeeId: empId || '',
      contactAddress: emp?.address || prev.contactAddress,
      contactPhone: emp?.mobile || prev.contactPhone,
    }));
  };

  const handleSubmit = async (submitForApproval, addAnother = false) => {
    setSaving(true);
    try {
      const payload = { ...form, companyId };
      const saved = isEdit
        ? await leaveService.updateLeaveApplication(id, payload, { submitForApproval })
        : await leaveService.createLeaveApplication(payload, { submitForApproval });
      addToast({
        title: submitForApproval ? 'Leave Submitted for Approval' : 'Leave Draft Saved',
        message: `${saved.applicationNumber} (${saved.requestedDays} day(s)) saved.`,
        type: 'success',
      });
      if (addAnother) {
        setForm((prev) => ({
          ...prev,
          employeeId: '',
          reason: '',
          contactAddress: '',
          contactPhone: '',
        }));
      } else {
        navigate('/payroll/leave/applications');
      }
    } catch (err) {
      if (err.fieldErrors) setErrors(err.fieldErrors);
      addToast({ title: 'Submission Failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const favorited = isFavorite('/payroll/leave/apply');

  return (
    <div className="screen-pay-leave-form">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Leave', to: '/payroll/leave' },
          { label: isEdit ? 'Edit Leave' : 'Leave Creation' },
        ]}
      />

      <div className="screen-pay-leave-form__header">
        <div>
          <h1>{isEdit ? 'Edit Leave Application' : 'Leave Creation'}</h1>
          <p>
            Applies against live leave balances without deducting until HR/Manager approval.
          </p>
        </div>
        <Button
          variant="outline"
          icon={Star}
          onClick={() =>
            toggleFavorite({
              path: '/payroll/leave/apply',
              label: 'Leave Application',
              module: 'Payroll',
            })
          }
        >
          {favorited ? 'Favorited' : 'Add To Favorites'}
        </Button>
      </div>

      <Card title="Personal Details">
        <div className="screen-pay-leave-form__grid">
          <SearchableDropdown
            label="Branch"
            required
            clearable={false}
            options={(masters.branches || []).map((b) => ({ value: b.id, label: b.name }))}
            value={form.branchId}
            onChange={(val) => setForm((prev) => ({ ...prev, branchId: val || '', employeeId: '' }))}
            error={errors.branchId}
          />
          <SearchableDropdown
            label="Department"
            required
            clearable={false}
            options={(masters.departments || []).map((d) => ({ value: d.id, label: d.name }))}
            value={form.departmentId}
            onChange={(val) => setForm((prev) => ({ ...prev, departmentId: val || '', employeeId: '' }))}
            error={errors.departmentId}
          />
          <SearchableDropdown
            label="Employee"
            required
            clearable={false}
            options={filteredEmployees.map((e) => ({
              value: e.id,
              label: `${e.code} — ${e.name}`,
            }))}
            value={form.employeeId}
            onChange={handleEmployeeSelect}
            error={errors.employeeId}
          />
        </div>
      </Card>

      <Card title="Live Employee Leave Entitlements" subtitle="Uncommitted pending requests remain separate">
        <LeaveBalanceCards balances={balances} />
      </Card>

      <Card title="Official Details">
        <div className="screen-pay-leave-form__grid">
          <DatePicker
            label="Apply Date"
            value={form.applicationDate}
            onChange={(e) => setForm((prev) => ({ ...prev, applicationDate: e.target.value }))}
            helperText={`Displayed: ${formatDateDDMMYYYY(form.applicationDate)}`}
          />
          <SearchableDropdown
            label="Leave Type"
            required
            clearable={false}
            options={policies.map((p) => ({
              value: p.leaveTypeCode,
              label: `${p.leaveTypeCode} — ${p.leaveTypeName}`,
            }))}
            value={form.leaveTypeCode}
            onChange={(val) => setForm((prev) => ({ ...prev, leaveTypeCode: val || 'CL' }))}
            error={errors.leaveTypeCode}
          />
          <DatePicker
            label="Leave From Date"
            required
            value={form.fromDate}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                fromDate: e.target.value,
                toDate: prev.isHalfDay ? e.target.value : prev.toDate,
              }))
            }
            error={errors.fromDate}
          />
          <DatePicker
            label="Leave To Date"
            required
            value={form.toDate}
            disabled={form.isHalfDay}
            onChange={(e) => setForm((prev) => ({ ...prev, toDate: e.target.value }))}
            error={errors.toDate}
          />
          <InputField
            label="Leave Balance"
            readOnly
            value={`${availDays} day(s)`}
          />
          <InputField
            label="Leave Days / Lose of Pay"
            readOnly
            value={`${requestedDays} Day(s) / ${estLossOfPay} LOP`}
            helperText={`Excluded ${daySummary.excludedWeeklyOffs || 0} Week Off, ${daySummary.excludedHolidays || 0} Holiday`}
          />
        </div>

        <div className="screen-pay-leave-form__halfday">
          <Checkbox
            label="Half Day Leave (0.5 Day)"
            checked={form.isHalfDay}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                isHalfDay: e.target.checked,
                toDate: e.target.checked ? prev.fromDate : prev.toDate,
              }))
            }
          />
          {form.isHalfDay && (
            <SearchableDropdown
              label="Half-Day Session"
              clearable={false}
              options={[
                { value: 'First Half', label: 'First Half (Forenoon)' },
                { value: 'Second Half', label: 'Second Half (Afternoon)' },
              ]}
              value={form.halfDaySession}
              onChange={(val) => setForm((prev) => ({ ...prev, halfDaySession: val || 'First Half' }))}
            />
          )}
        </div>

        <div className="screen-pay-leave-form__grid screen-pay-leave-form__grid--contact">
          <InputField
            label="Reasons"
            required
            multiline
            rows={3}
            value={form.reason}
            onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))}
            error={errors.reason}
          />
          <InputField
            label="Address (During Leave)"
            multiline
            rows={3}
            value={form.contactAddress}
            onChange={(e) => setForm((prev) => ({ ...prev, contactAddress: e.target.value }))}
          />
          <InputField
            label="Ph (Contact Number)"
            value={form.contactPhone}
            onChange={(e) => setForm((prev) => ({ ...prev, contactPhone: e.target.value }))}
          />
        </div>
      </Card>

      <div className="screen-pay-leave-form__actions">
        <Button variant="outline" icon={X} onClick={() => navigate('/payroll/leave/applications')}>
          Cancel
        </Button>
        <Button variant="secondary" icon={Save} loading={saving} onClick={() => handleSubmit(false, false)}>
          Save Draft
        </Button>
        <Button variant="outline" icon={PlusCircle} loading={saving} onClick={() => handleSubmit(true, true)}>
          Save &amp; Add
        </Button>
        <Button variant="primary" icon={Save} loading={saving} onClick={() => handleSubmit(true, false)}>
          Save &amp; Submit
        </Button>
      </div>
    </div>
  );
}

export default LeaveApplicationForm;
