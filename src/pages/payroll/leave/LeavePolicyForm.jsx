import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { Breadcrumbs, Button, Card, Checkbox, InputField, SearchableDropdown } from '../../../components';
import { ACCRUAL_FREQUENCIES, leavePolicyService } from '../../../services/leavePolicyService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './LeavePolicyForm.css';

export function LeavePolicyForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [form, setForm] = useState({
    leaveTypeCode: '',
    leaveTypeName: '',
    name: '',
    policyPeriod: '2026-2027',
    annualEntitlement: 12,
    accrualFrequency: 'Monthly',
    maxCarryForwardDays: 0,
    halfDayAllowed: true,
    isLossOfPay: false,
    excludeHolidays: true,
    excludeWeeklyOffs: true,
    status: 'Active',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!companyId || !isEdit) return undefined;
    let active = true;
    leavePolicyService.getLeavePolicyById(id, companyId).then((pol) => {
      if (!active || !pol) return;
      setForm({
        leaveTypeCode: pol.leaveTypeCode || '',
        leaveTypeName: pol.leaveTypeName || '',
        name: pol.name || `${pol.leaveTypeName || ''} Policy`.trim(),
        policyPeriod: pol.policyPeriod || '2026-2027',
        annualEntitlement: pol.annualEntitlement ?? 12,
        accrualFrequency: pol.accrualFrequency || 'Monthly',
        maxCarryForwardDays: pol.maxCarryForwardDays ?? 0,
        halfDayAllowed: pol.halfDayAllowed !== false,
        isLossOfPay: Boolean(pol.isLossOfPay),
        excludeHolidays: Boolean(pol.excludeHolidays),
        excludeWeeklyOffs: Boolean(pol.excludeWeeklyOffs),
        status: pol.status || 'Active',
      });
    });
    return () => {
      active = false;
    };
  }, [companyId, id, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        name: form.name || `${form.leaveTypeName} Policy`,
        companyId,
      };
      const saved = await leavePolicyService.saveLeavePolicy(payload, id);
      addToast({
        title: 'Leave Policy Saved',
        message: `${saved.leaveTypeCode} — ${saved.leaveTypeName}`,
        type: 'success',
      });
      navigate('/payroll/leave/policies');
    } catch (err) {
      addToast({ title: 'Save Failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="screen-pay-leave-pol-form">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Leave Policies', to: '/payroll/leave/policies' },
          { label: isEdit ? 'Edit Policy' : 'New Policy' },
        ]}
      />

      <div className="screen-pay-leave-pol-form__header">
        <div>
          <h1>{isEdit ? 'Configure Leave Policy' : 'New Leave Policy'}</h1>
          <p>Define entitlement rules used by leave validation and payroll proration.</p>
        </div>
        <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/payroll/leave/policies')}>
          Back to Policies
        </Button>
      </div>

      <form onSubmit={handleSubmit}>
        <Card title="Policy Rules">
          <div className="screen-pay-leave-pol-form__grid">
            <InputField
              label="Leave Type Code"
              required
              disabled={isEdit}
              value={form.leaveTypeCode}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, leaveTypeCode: e.target.value.toUpperCase() }))
              }
              placeholder="e.g., CL, SL, EL"
            />
            <InputField
              label="Leave Type Name"
              required
              value={form.leaveTypeName}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  leaveTypeName: e.target.value,
                  name: prev.name || `${e.target.value} Policy`,
                }))
              }
            />
            <InputField
              label="Policy Name"
              required
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            />
            <InputField
              label="Annual Entitlement (Days)"
              type="number"
              min="0"
              step="0.5"
              value={form.annualEntitlement}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, annualEntitlement: Number(e.target.value) }))
              }
            />
            <SearchableDropdown
              label="Accrual Frequency"
              clearable={false}
              options={ACCRUAL_FREQUENCIES.map((f) => ({ value: f, label: f }))}
              value={form.accrualFrequency}
              onChange={(val) =>
                setForm((prev) => ({ ...prev, accrualFrequency: val || 'Monthly' }))
              }
            />
            <InputField
              label="Max Carry Forward Days"
              type="number"
              min="0"
              value={form.maxCarryForwardDays}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, maxCarryForwardDays: Number(e.target.value) }))
              }
            />
          </div>

          <div className="screen-pay-leave-pol-form__checks">
            <Checkbox
              label="Loss of Pay Leave Type (Unpaid)"
              checked={form.isLossOfPay}
              onChange={(e) => setForm((prev) => ({ ...prev, isLossOfPay: e.target.checked }))}
            />
            <Checkbox
              label="Allow Half-Day Applications"
              checked={form.halfDayAllowed}
              onChange={(e) => setForm((prev) => ({ ...prev, halfDayAllowed: e.target.checked }))}
            />
            <Checkbox
              label="Exclude Public Holidays from Leave Count"
              checked={form.excludeHolidays}
              onChange={(e) => setForm((prev) => ({ ...prev, excludeHolidays: e.target.checked }))}
            />
            <Checkbox
              label="Exclude Weekly Offs from Leave Count"
              checked={form.excludeWeeklyOffs}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, excludeWeeklyOffs: e.target.checked }))
              }
            />
            <Checkbox
              label="Active"
              checked={form.status !== 'Inactive'}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, status: e.target.checked ? 'Active' : 'Inactive' }))
              }
            />
          </div>
        </Card>

        <div className="screen-pay-leave-pol-form__actions">
          <Button variant="outline" onClick={() => navigate('/payroll/leave/policies')}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" icon={Save} loading={saving}>
            Save Policy
          </Button>
        </div>
      </form>
    </div>
  );
}

export default LeavePolicyForm;
