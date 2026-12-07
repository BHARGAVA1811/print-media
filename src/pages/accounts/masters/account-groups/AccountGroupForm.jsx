import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ConfirmDialog,
  FormActions,
  FormSection,
  InputField,
  SearchableDropdown,
} from '../../../../components';
import { accountGroupService } from '../../../../services/accountGroupService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import './AccountGroupForm.css';

const CATEGORIES = ['Assets', 'Liabilities', 'Income', 'Expenses'];

export function AccountGroupForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const { selectedCompany } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const companyId = selectedCompany?.id || '';

  const [form, setForm] = useState({
    code: '',
    name: '',
    parentId: '',
    category: 'Assets',
    accountOrder: '10',
    description: '',
    status: 'Active',
  });
  const [groups, setGroups] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    accountGroupService.getAll({ companyId }).then((list) => {
      if (active) setGroups(list);
    });

    if (id) {
      accountGroupService.getById(id, companyId).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          name: rec.name || '',
          parentId: rec.parentId || '',
          category: rec.category || 'Assets',
          accountOrder: String(rec.accountOrder ?? 0),
          description: rec.description || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      accountGroupService.getNextCode(companyId).then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }

    return () => {
      active = false;
    };
  }, [id, companyId]);

  const parentOptions = useMemo(
    () => [
      { value: '', label: 'Primary (Root Group)', meta: 'Top-level' },
      ...groups
        .filter((g) => g.id !== id)
        .map((g) => ({ value: g.id, label: g.name, meta: `${g.code} · ${g.category}` })),
    ],
    [groups, id]
  );

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Group Name is required.';
    if (!form.category) next.category = 'Category is required.';
    if (form.accountOrder !== '' && Number.isNaN(Number(form.accountOrder))) {
      next.accountOrder = 'Account Order must be a number.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        companyId,
        parentId: form.parentId || null,
        accountOrder: Number(form.accountOrder || 0),
      };
      if (isEdit && id) {
        await accountGroupService.update(id, payload);
        addToast({ type: 'success', title: 'Updated', message: `${form.name} updated.` });
        navigate('/accounts/masters/account-groups');
      } else {
        await accountGroupService.create(payload);
        addToast({ type: 'success', title: 'Saved', message: `${form.name} created.` });
        if (stayAndReset) {
          const nextCode = await accountGroupService.getNextCode(companyId);
          setForm({
            code: nextCode,
            name: '',
            parentId: '',
            category: form.category,
            accountOrder: String(Number(form.accountOrder || 0) + 10),
            description: '',
            status: 'Active',
          });
          setDirty(false);
        } else {
          navigate('/accounts/masters/account-groups');
        }
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Validation Error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const attemptNav = (target) => {
    if (dirty && !isView) {
      setPendingNav(target);
      setConfirmLeaveOpen(true);
      return;
    }
    navigate(target);
  };

  return (
    <form
      className="screen-agrp-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={isView ? 'View Account Group' : isEdit ? 'Edit Account Group' : 'New Account Group'}
        subtitle="Define chart-of-accounts parent hierarchy and display sequence (Doc p.29)"
      >
        <div className="screen-agrp-form__grid">
          <InputField
            label="Group Code"
            value={form.code}
            onChange={(e) => {
              setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }));
              setDirty(true);
            }}
            disabled={isView}
          />

          <InputField
            label="Account Group Name"
            value={form.name}
            onChange={(e) => {
              setForm((p) => ({ ...p, name: e.target.value }));
              setDirty(true);
              if (errors.name) setErrors((p) => ({ ...p, name: '' }));
            }}
            placeholder="e.g., Sundry Debtors, Direct Expenses"
            error={errors.name}
            disabled={isView}
            required
          />

          <SearchableDropdown
            label="Parent Account Group"
            options={parentOptions}
            value={form.parentId}
            onChange={(val) => {
              setForm((p) => ({ ...p, parentId: val }));
              setDirty(true);
            }}
            placeholder="Primary (Root Group)"
            helperText="Leave empty for Primary Root Group; circular hierarchies are blocked."
            disabled={isView}
          />

          <div className="ui-field">
            <label className="ui-field__label">
              <span>Account Category</span>
              <span className="ui-field__required">*</span>
            </label>
            <select
              className="screen-agrp-form__select"
              value={form.category}
              onChange={(e) => {
                setForm((p) => ({ ...p, category: e.target.value }));
                setDirty(true);
              }}
              disabled={isView}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <InputField
            label="Account Order"
            type="number"
            value={form.accountOrder}
            onChange={(e) => {
              setForm((p) => ({ ...p, accountOrder: e.target.value }));
              setDirty(true);
            }}
            error={errors.accountOrder}
            disabled={isView}
          />

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-agrp-form__select"
              value={form.status}
              onChange={(e) => {
                setForm((p) => ({ ...p, status: e.target.value }));
                setDirty(true);
              }}
              disabled={isView}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="screen-agrp-form__full">
            <InputField
              label="Description"
              multiline
              rows={3}
              value={form.description}
              onChange={(e) => {
                setForm((p) => ({ ...p, description: e.target.value }));
                setDirty(true);
              }}
              disabled={isView}
            />
          </div>
        </div>
      </FormSection>

      <FormActions
        isEdit={isEdit}
        isView={isView}
        saving={saving}
        onSaveAndNew={() => persist(true)}
        onGoToList={() => attemptNav('/accounts/masters/account-groups')}
        onCancel={() => attemptNav('/accounts/masters/account-groups')}
        onEditFromView={() => navigate(`/accounts/masters/account-groups/${id}/edit`)}
      />

      <ConfirmDialog
        isOpen={confirmLeaveOpen}
        onClose={() => setConfirmLeaveOpen(false)}
        onConfirm={() => {
          setConfirmLeaveOpen(false);
          navigate(pendingNav);
        }}
        title="Unsaved Changes"
        message="You have unsaved changes. Leave without saving?"
        confirmLabel="Discard"
        tone="warning"
      />
    </form>
  );
}

export default AccountGroupForm;
