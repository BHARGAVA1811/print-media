import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, Save, Star, X } from 'lucide-react';
import { Breadcrumbs, Button, Card, InputField, SearchableDropdown } from '../../../components';
import { optionalHolidayService } from '../../../services/optionalHolidayService';
import { holidayCalendarService } from '../../../services/holidayCalendarService';
import { employeeService } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useApp } from '../../../hooks/useApp';
import { useToast } from '../../../hooks/useToast';
import './OptionalHolidayApplicationForm.css';

export function OptionalHolidayApplicationForm() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { isFavorite, toggleFavorite } = useApp();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [employees, setEmployees] = useState([]);
  const [optionalHolidays, setOptionalHolidays] = useState([]);
  const [balanceInfo, setBalanceInfo] = useState({ availableBalance: 0, entitlement: 2, used: 0 });

  const [form, setForm] = useState({
    branchId: activeBranch && activeBranch !== 'ALL' ? activeBranch : '',
    departmentId: 'DEPT-SCS',
    employeeId: '',
    holidayId: '',
    remarks: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({ companyId }),
      holidayCalendarService.getHolidayCalendar({ companyId, holidayType: 'Optional Holiday' }),
    ])
      .then(([masterRes, empRes, holRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setEmployees(empRes);
        setOptionalHolidays(holRes.filter((h) => h.status !== 'Inactive'));
        setForm((prev) => ({
          ...prev,
          branchId: prev.branchId || masterRes.branches?.[0]?.id || '',
        }));
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, addToast]);

  useEffect(() => {
    if (!companyId || !form.employeeId) return undefined;
    let active = true;
    optionalHolidayService
      .getOptionalHolidayBalance(companyId, form.employeeId)
      .then((bal) => {
        if (active) setBalanceInfo(bal);
      });
    return () => {
      active = false;
    };
  }, [companyId, form.employeeId]);

  const filteredEmployees = employees.filter(
    (e) =>
      e.status !== 'Inactive' &&
      (!form.branchId || form.branchId === 'ALL' || e.branchId === form.branchId) &&
      (!form.departmentId || e.departmentId === form.departmentId)
  );

  const handleSave = async (addAnother = false) => {
    setSaving(true);
    try {
      const created = await optionalHolidayService.createOptionalHolidayApplication(
        { ...form, companyId },
        { submitForApproval: true }
      );
      addToast({
        title: 'Optional Holiday Submitted',
        message: `${created.applicationNumber} (${created.holidayName}) sent for approval.`,
        type: 'success',
      });
      if (addAnother) {
        setForm((prev) => ({ ...prev, employeeId: '', holidayId: '', remarks: '' }));
      } else {
        navigate('/payroll/optional-holidays');
      }
    } catch (err) {
      addToast({ title: 'Submission Failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const favorited = isFavorite('/payroll/optional-holidays/apply');

  return (
    <div className="screen-pay-oh-form">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Optional Holidays', to: '/payroll/optional-holidays' },
          { label: 'Optional Holiday Application' },
        ]}
      />

      <div className="screen-pay-oh-form__header">
        <div>
          <h1>Optional Holiday Application</h1>
        </div>
        <Button
          variant="outline"
          icon={Star}
          onClick={() =>
            toggleFavorite({
              path: '/payroll/optional-holidays/apply',
              label: 'Optional Holiday Application',
              module: 'Payroll',
            })
          }
        >
          {favorited ? 'Favorited' : 'Add To Favorites'}
        </Button>
      </div>

      <Card title="Personal Details">
        <div className="screen-pay-oh-form__grid">
          <SearchableDropdown
            label="Branch"
            required
            clearable={false}
            options={(masters.branches || []).map((b) => ({ value: b.id, label: b.name }))}
            value={form.branchId}
            onChange={(val) => setForm((prev) => ({ ...prev, branchId: val || '', employeeId: '' }))}
          />
          <SearchableDropdown
            label="Department"
            required
            clearable={false}
            options={(masters.departments || []).map((d) => ({ value: d.id, label: d.name }))}
            value={form.departmentId}
            onChange={(val) =>
              setForm((prev) => ({ ...prev, departmentId: val || '', employeeId: '' }))
            }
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
            onChange={(val) => setForm((prev) => ({ ...prev, employeeId: val || '' }))}
          />
        </div>
      </Card>

      <Card title="Official Details">
        <div className="screen-pay-oh-form__grid">
          <SearchableDropdown
            label="Optional Holiday"
            required
            clearable={false}
            options={optionalHolidays.map((h) => ({
              value: h.id,
              label: `${h.name} (${h.date})`,
            }))}
            value={form.holidayId}
            onChange={(val) => setForm((prev) => ({ ...prev, holidayId: val || '' }))}
          />
          <InputField
            label="Balance"
            readOnly
            value={
              form.employeeId
                ? `${balanceInfo.availableBalance} of ${balanceInfo.entitlement} Remaining (${balanceInfo.used} Used)`
                : 'Select Employee'
            }
          />
          <InputField
            label="Remarks"
            value={form.remarks}
            onChange={(e) => setForm((prev) => ({ ...prev, remarks: e.target.value }))}
            placeholder="Optional festival/personal note..."
          />
        </div>
      </Card>

      <div className="screen-pay-oh-form__actions">
        <Button variant="outline" icon={X} onClick={() => navigate('/payroll/optional-holidays')}>
          Cancel
        </Button>
        <Button variant="secondary" icon={PlusCircle} loading={saving} onClick={() => handleSave(true)}>
          Save &amp; Add
        </Button>
        <Button variant="primary" icon={Save} loading={saving} onClick={() => handleSave(false)}>
          Save
        </Button>
      </div>
    </div>
  );
}

export default OptionalHolidayApplicationForm;
