import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  DatePicker,
  InputField,
  Modal,
  SearchableDropdown,
} from '../../../components';
import { HolidayCalendarGrid } from '../../../components/payroll';
import { HOLIDAY_TYPES, holidayCalendarService } from '../../../services/holidayCalendarService';
import { employeeService } from '../../../services/employeeService';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './HolidayCalendar.css';

export function HolidayCalendar() {
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [branchId, setBranchId] = useState('ALL');
  const [holidayType, setHolidayType] = useState('all');
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [] });
  const [holidays, setHolidays] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    date: getPayrollTodayISO(),
    holidayType: 'Public Holiday',
    branchId: 'ALL',
    description: '',
  });

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      holidayCalendarService.getHolidayCalendar({
        companyId,
        branchId,
        holidayType,
        includeInactive: true,
      }),
    ])
      .then(([masterRes, holRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setHolidays(holRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, holidayType, refreshTick, addToast]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      date: getPayrollTodayISO(),
      holidayType: 'Public Holiday',
      branchId: 'ALL',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (hol) => {
    setEditing(hol);
    setForm({
      name: hol.name,
      date: hol.date,
      holidayType: hol.holidayType,
      branchId: (hol.applicableBranches && hol.applicableBranches[0]) || 'ALL',
      description: hol.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        companyId,
        name: form.name,
        date: form.date,
        holidayType: form.holidayType,
        applicableBranches: [form.branchId || 'ALL'],
        description: form.description,
      };
      if (editing) {
        await holidayCalendarService.updateHoliday(editing.id, payload);
      } else {
        await holidayCalendarService.createHoliday(payload);
      }
      addToast({ title: 'Holiday Saved', message: `${form.name} (${form.date})`, type: 'success' });
      setModalOpen(false);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Save Failed', message: err.message, type: 'error' });
    }
  };

  const handleToggleActive = async (hol) => {
    const nextStatus = hol.status === 'Inactive' ? 'Active' : 'Inactive';
    await holidayCalendarService.updateHoliday(hol.id, { status: nextStatus });
    setRefreshTick((t) => t + 1);
  };

  return (
    <div className="screen-pay-holidays">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Holiday Calendar' },
        ]}
      />

      <div className="screen-pay-holidays__header">
        <div>
          <h1>Company &amp; Branch Holiday Calendar</h1>
          <p>
            Public/Company holidays mark eligible staff automatically; Optional holidays require an
            approved Optional Holiday Application.
          </p>
        </div>
        <Button variant="primary" icon={Plus} onClick={openCreate}>
          Add Holiday
        </Button>
      </div>

      <div className="screen-pay-holidays__filters">
        <SearchableDropdown
          label="Branch Filter"
          clearable={false}
          options={[
            { value: 'ALL', label: 'All Branches' },
            ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
          ]}
          value={branchId}
          onChange={(val) => setBranchId(val || 'ALL')}
        />
        <SearchableDropdown
          label="Holiday Type"
          clearable={false}
          options={[
            { value: 'all', label: 'All Types' },
            ...HOLIDAY_TYPES.map((t) => ({ value: t, label: t })),
          ]}
          value={holidayType}
          onChange={(val) => setHolidayType(val || 'all')}
        />
      </div>

      <HolidayCalendarGrid
        holidays={holidays}
        branches={masters.branches}
        onEdit={openEdit}
        onToggleActive={handleToggleActive}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Holiday' : 'Add Holiday'}
      >
        <form className="screen-pay-holidays__modal-form" onSubmit={handleSave}>
          <InputField
            label="Holiday Name"
            required
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          />
          <DatePicker
            label="Date"
            required
            value={form.date}
            onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
          />
          <SearchableDropdown
            label="Type"
            clearable={false}
            options={HOLIDAY_TYPES.map((t) => ({ value: t, label: t }))}
            value={form.holidayType}
            onChange={(val) => setForm((prev) => ({ ...prev, holidayType: val || 'Public Holiday' }))}
          />
          <SearchableDropdown
            label="Branch Scope"
            clearable={false}
            options={[
              { value: 'ALL', label: 'All Branches' },
              ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
            ]}
            value={form.branchId}
            onChange={(val) => setForm((prev) => ({ ...prev, branchId: val || 'ALL' }))}
          />
          <div className="screen-pay-holidays__modal-btns">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Holiday
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default HolidayCalendar;
