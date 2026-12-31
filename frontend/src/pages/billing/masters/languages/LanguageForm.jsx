import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog, FormActions, FormSection, InputField } from '../../../../components';
import { billingMasterGatewayService } from '../../../../services/billingMasterGatewayService';
import { useToast } from '../../../../hooks/useToast';
import './LanguageForm.css';

export function LanguageForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    code: '',
    name: '',
    status: 'Active',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    if (id) {
      billingMasterGatewayService.languages.getById(id).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          name: rec.name || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      billingMasterGatewayService.languages.getNextCode().then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }
    return () => {
      active = false;
    };
  }, [id]);

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Language Name is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      if (isEdit && id) {
        await billingMasterGatewayService.languages.update(id, form);
        addToast({ type: 'success', title: 'Updated', message: `${form.name} updated.` });
        navigate('/billing/masters/languages');
      } else {
        await billingMasterGatewayService.languages.create(form);
        addToast({ type: 'success', title: 'Saved', message: `${form.name} created.` });
        if (stayAndReset) {
          const nextCode = await billingMasterGatewayService.languages.getNextCode();
          setForm({ code: nextCode, name: '', status: 'Active' });
          setDirty(false);
        } else {
          navigate('/billing/masters/languages');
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
      className="screen-lng-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={isView ? 'View Language' : isEdit ? 'Edit Language' : 'New Language'}
        subtitle="Standard master list used across publications and channels (Doc p.18)"
      >
        <div className="screen-lng-form__grid">
          <InputField
            label="Language Code"
            value={form.code}
            onChange={(e) => {
              setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }));
              setDirty(true);
            }}
            disabled={isView}
            placeholder="e.g., TEL, ENG, HIN"
          />

          <InputField
            label="Language Name"
            value={form.name}
            onChange={(e) => {
              setForm((p) => ({ ...p, name: e.target.value }));
              setDirty(true);
              if (errors.name) setErrors((p) => ({ ...p, name: '' }));
            }}
            placeholder="e.g., Telugu, English, Hindi"
            error={errors.name}
            disabled={isView}
            required
          />

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-lng-form__select"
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
        </div>
      </FormSection>

      <FormActions
        isEdit={isEdit}
        isView={isView}
        saving={saving}
        onSaveAndNew={() => persist(true)}
        onGoToList={() => attemptNav('/billing/masters/languages')}
        onCancel={() => attemptNav('/billing/masters/languages')}
        onEditFromView={() => navigate(`/billing/masters/languages/${id}/edit`)}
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

export default LanguageForm;
