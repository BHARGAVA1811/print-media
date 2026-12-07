import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { Breadcrumbs, Button, Card, InputField, SearchableDropdown } from '../../../components';
import { SalaryBreakdown } from '../../../components/payroll';
import { salaryStructureService } from '../../../services/salaryStructureService';
import { resolveSalaryComponents } from '../../../utils/payrollCalculationUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './SalaryStructureForm.css';

const DEFAULT_COMPONENTS = [
  { code: 'BASIC', name: 'Basic Pay', category: 'Earning', calculationType: 'FIXED', defaultAmount: 25000, baseComponentCode: '', percentage: 0 },
  { code: 'HRA', name: 'House Rent Allowance', category: 'Earning', calculationType: 'PERCENT_OF_COMPONENT', baseComponentCode: 'BASIC', percentage: 40, defaultAmount: 0 },
  { code: 'CONV', name: 'Conveyance Allowance', category: 'Earning', calculationType: 'FIXED', defaultAmount: 3000, baseComponentCode: '', percentage: 0 },
  { code: 'PT', name: 'Professional Tax', category: 'Deduction', calculationType: 'FIXED', defaultAmount: 200, baseComponentCode: '', percentage: 0 },
];

export function SalaryStructureForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [components, setComponents] = useState(DEFAULT_COMPONENTS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!companyId || !isEdit) return undefined;
    let active = true;
    salaryStructureService.getSalaryStructureById(id, companyId).then((st) => {
      if (!active || !st) return;
      setName(st.name || '');
      setCode(st.code || '');
      setComponents(st.components || DEFAULT_COMPONENTS);
    });
    return () => {
      active = false;
    };
  }, [companyId, id, isEdit]);

  const updateRow = (idx, key, value) => {
    setComponents((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row))
    );
  };

  const addRow = () => {
    setComponents((prev) => [
      ...prev,
      {
        code: `COMP${prev.length + 1}`,
        name: 'Allowance / Deduction',
        category: 'Earning',
        calculationType: 'FIXED',
        baseComponentCode: '',
        percentage: 0,
        defaultAmount: 0,
      },
    ]);
  };

  const removeRow = (idx) => {
    setComponents((prev) => prev.filter((_, i) => i !== idx));
  };

  let preview = { earnings: [], deductions: [], monthlyGrossSalary: 0, monthlyDeductions: 0, estimatedMonthlyNet: 0, error: '' };
  try {
    const resolved = resolveSalaryComponents(components);
    preview = { ...resolved, error: '' };
  } catch (err) {
    preview.error = err.message;
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await salaryStructureService.saveSalaryStructure(
        { companyId, name, code, components, status: 'Active' },
        id
      );
      addToast({ title: 'Salary Structure Saved', message: saved.name, type: 'success' });
      navigate('/payroll/salary/structures');
    } catch (err) {
      addToast({ title: 'Validation Error', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const baseCodeOptions = [
    { value: '', label: 'Select Base Code' },
    ...components.map((c) => ({ value: c.code, label: c.code })),
  ];

  return (
    <div className="screen-pay-sal-form">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Salary Structures', to: '/payroll/salary/structures' },
          { label: isEdit ? 'Edit Structure' : 'New Structure' },
        ]}
      />

      <div className="screen-pay-sal-form__header">
        <div>
          <h1>{isEdit ? 'Edit Salary Structure' : 'Create Salary Structure'}</h1>
          <p>Circular component dependencies are automatically blocked before saving.</p>
        </div>
        <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/payroll/salary/structures')}>
          Back
        </Button>
      </div>

      <form onSubmit={handleSave} className="screen-pay-sal-form__form">
        <Card title="Template Header">
          <div className="screen-pay-sal-form__grid">
            <InputField
              label="Structure Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Standard Agency Staff"
            />
            <InputField
              label="Structure Code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g., STD-AGENCY"
            />
          </div>
        </Card>

        <Card
          title="Earnings &amp; Deductions Rules"
          headerActions={
            <Button size="sm" variant="outline" icon={Plus} onClick={addRow}>
              Add Component
            </Button>
          }
        >
          <div className="screen-pay-sal-form__rows">
            {components.map((row, idx) => (
              <div key={`${row.code}-${idx}`} className="screen-pay-sal-form__row">
                <InputField
                  label="Code"
                  value={row.code}
                  onChange={(e) => updateRow(idx, 'code', e.target.value.toUpperCase())}
                />
                <InputField
                  label="Component Name"
                  value={row.name}
                  onChange={(e) => updateRow(idx, 'name', e.target.value)}
                />
                <SearchableDropdown
                  label="Category"
                  clearable={false}
                  options={[
                    { value: 'Earning', label: 'Earning' },
                    { value: 'Deduction', label: 'Deduction' },
                  ]}
                  value={row.category}
                  onChange={(val) => updateRow(idx, 'category', val || 'Earning')}
                />
                <SearchableDropdown
                  label="Calculation Type"
                  clearable={false}
                  options={[
                    { value: 'FIXED', label: 'Fixed Amount' },
                    { value: 'PERCENT_OF_COMPONENT', label: '% of Component' },
                    { value: 'MANUAL', label: 'Manual Override' },
                  ]}
                  value={row.calculationType}
                  onChange={(val) => updateRow(idx, 'calculationType', val || 'FIXED')}
                />
                {row.calculationType === 'PERCENT_OF_COMPONENT' ? (
                  <>
                    <SearchableDropdown
                      label="Base Component"
                      clearable={false}
                      options={baseCodeOptions}
                      value={row.baseComponentCode || ''}
                      onChange={(val) => updateRow(idx, 'baseComponentCode', val || '')}
                    />
                    <InputField
                      label="Percent %"
                      type="number"
                      step="0.1"
                      value={row.percentage ?? 0}
                      onChange={(e) => updateRow(idx, 'percentage', Number(e.target.value))}
                    />
                  </>
                ) : (
                  <InputField
                    label="Default Amount (INR)"
                    type="number"
                    step="1"
                    value={row.defaultAmount ?? 0}
                    onChange={(e) => updateRow(idx, 'defaultAmount', Number(e.target.value))}
                  />
                )}
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => removeRow(idx)}>
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Live Formula Preview">
          {preview.error ? (
            <p className="screen-pay-sal-form__err">{preview.error}</p>
          ) : (
            <SalaryBreakdown
              earnings={preview.earnings}
              deductions={preview.deductions}
              grossAmount={preview.monthlyGrossSalary}
              totalDeductions={preview.monthlyDeductions}
              netPay={preview.estimatedMonthlyNet}
            />
          )}
        </Card>

        <div className="screen-pay-sal-form__actions">
          <Button variant="outline" onClick={() => navigate('/payroll/salary/structures')}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" icon={Save} loading={saving}>
            Save Structure
          </Button>
        </div>
      </form>
    </div>
  );
}

export default SalaryStructureForm;
